from __future__ import annotations

import hashlib
import secrets
import time
from datetime import datetime, timedelta, timezone
from typing import Any

import jwt
from bson import ObjectId
from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, Response, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field
from pymongo import ReturnDocument

from ..config import settings
from ..core.permissions import allows
from ..core.security import decode_token, issue_token, verify_password
from ..database import db
from ..dependencies import current_driver, current_staff, require_csrf
from ..tracking import trip_connections
from route_service import RouteProviderError, geocode as geocode_place, route as calculate_road_route

router = APIRouter(tags=["dispatch and tracking"])
ACTIVE_STATUSES = {"Scheduled", "Assigned", "Driver En Route", "Arrived at Pickup", "Started", "In Progress"}
TRIP_STATUSES = ACTIVE_STATUSES | {"Completed", "Cancelled"}
TRANSITIONS = {
    "Scheduled": {"Assigned", "Cancelled"}, "Assigned": {"Driver En Route", "Cancelled"},
    "Driver En Route": {"Arrived at Pickup", "Cancelled"}, "Arrived at Pickup": {"Started", "Cancelled"},
    "Started": {"In Progress", "Completed"}, "In Progress": {"Completed", "Cancelled"},
    "Completed": set(), "Cancelled": set(),
}
driver_login_attempts: dict[str, list[float]] = {}
fare_defaults = {"currency": "INR", "base_fare": None, "per_km": None, "minimum_km": 0, "driver_allowance": 0,
                 "waiting_per_hour": 0, "per_additional_stop": 0, "tax_percent": 0, "discount_flat": 0,
                 "tolls_included": False, "parking_included": False}


class DriverLogin(BaseModel):
    driver_id: str = Field(min_length=2, max_length=40)
    password: str = Field(min_length=1, max_length=256)


class TripCreate(BaseModel):
    booking_reference: str = Field(min_length=5, max_length=40)
    scheduled_start: datetime
    scheduled_end: datetime
    pickup_address: str = Field(min_length=2, max_length=300)
    destination_address: str = Field(min_length=2, max_length=300)
    stops: list[str] = Field(default_factory=list, max_length=10)
    pickup: tuple[float, float] | None = None
    destination: tuple[float, float] | None = None
    route: dict[str, Any] | None = None
    estimated_fare: float | None = Field(default=None, ge=0)
    notes: str = Field(default="", max_length=3000)


class AssignTrip(BaseModel):
    driver_id: str = Field(min_length=2, max_length=40)
    vehicle_id: str = Field(min_length=2, max_length=40)


class TripStatusBody(BaseModel):
    status: str
    odometer_km: float | None = Field(default=None, ge=0)
    note: str = Field(default="", max_length=3000)


class DriverTripStatus(BaseModel):
    status: str
    odometer_km: float | None = Field(default=None, ge=0)


class FareConfig(BaseModel):
    base_fare: float = Field(ge=0)
    per_km: float = Field(ge=0)
    minimum_km: float = Field(default=0, ge=0)
    driver_allowance: float = Field(default=0, ge=0)
    waiting_per_hour: float = Field(default=0, ge=0)
    per_additional_stop: float = Field(default=0, ge=0)
    tolls_included: bool = False
    parking_included: bool = False
    tax_percent: float = Field(default=0, ge=0, le=100)
    discount_flat: float = Field(default=0, ge=0)


class FareEstimate(BaseModel):
    distance_km: float = Field(gt=0, le=5000)
    stops: int = Field(default=0, ge=0, le=10)
    waiting_hours: float = Field(default=0, ge=0, le=100)
    tolls: float = Field(default=0, ge=0)
    parking: float = Field(default=0, ge=0)


class FinalFare(BaseModel):
    amount: float = Field(ge=0)
    note: str = Field(min_length=2, max_length=1000)


class RouteUpdate(BaseModel):
    route: dict[str, Any]


class GpsUpdate(BaseModel):
    trip_id: str = Field(min_length=1, max_length=40)
    vehicle_id: str = Field(min_length=2, max_length=40)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    accuracy_m: float = Field(ge=0, le=10000)
    speed_mps: float | None = Field(default=None, ge=0, le=150)
    heading: float | None = Field(default=None, ge=0, lt=360)
    timestamp: datetime


def _id(value: Any) -> str:
    return str(value) if isinstance(value, ObjectId) else value


def _jsonable(doc: dict | None) -> dict | None:
    if doc is None:
        return None
    return {key: _id(value) if not isinstance(value, (dict, list)) else _nested(value) for key, value in doc.items() if key != "password_hash"}


def _nested(value: Any) -> Any:
    if isinstance(value, ObjectId):
        return str(value)
    if isinstance(value, dict):
        return {key: _nested(item) for key, item in value.items()}
    if isinstance(value, list):
        return [_nested(item) for item in value]
    return value


def _staff_trip_scope(staff: dict, trip: dict) -> None:
    if not allows(staff["role"], "trips", "read"):
        raise HTTPException(403, "Trip access denied")
    if staff["role"] == "employee" and trip.get("assigned_employee_id") != staff["employee_id"]:
        raise HTTPException(403, "This trip is not assigned to you")


def _trip_query(trip_id: str) -> dict:
    if ObjectId.is_valid(trip_id):
        return {"_id": ObjectId(trip_id)}
    return {"reference": trip_id}


def _availability_conflicts(field: str, value: str, start: datetime, end: datetime, omit_id: ObjectId | None = None, booking_reference: str | None = None) -> bool:
    query: dict[str, Any] = {field: value, "status": {"$in": list(ACTIVE_STATUSES)}, "scheduled_start": {"$lt": end}, "scheduled_end": {"$gt": start}}
    if omit_id:
        query["_id"] = {"$ne": omit_id}
    if db.trips.find_one(query, {"_id": 1}) is not None:
        return True
    # Existing pre-dispatch bookings have dates but may not have time windows;
    # treat a same-day assigned legacy booking as occupied for the full day.
    legacy_query = {field: value, "travel_date": start.date().isoformat(), "status": {"$nin": ["Cancelled", "Completed"]}}
    if booking_reference:
        legacy_query["reference"] = {"$ne": booking_reference}
    return db.bookings.find_one(legacy_query, {"_id": 1}) is not None


def _reserve_dispatch_resource(collection_name: str, key: str, value: str, lock_id: str, now: datetime) -> bool:
    result = db[collection_name].find_one_and_update(
        {key: value, "$or": [{"dispatch_lock_until": {"$exists": False}}, {"dispatch_lock_until": {"$lte": now}}]},
        {"$set": {"dispatch_lock_id": lock_id, "dispatch_lock_until": now + timedelta(seconds=30)}},
        projection={"_id": 1}, return_document=ReturnDocument.AFTER)
    return bool(result)


def _release_dispatch_resource(collection_name: str, key: str, value: str, lock_id: str) -> None:
    db[collection_name].update_one({key: value, "dispatch_lock_id": lock_id}, {"$unset": {"dispatch_lock_id": "", "dispatch_lock_until": ""}})


@router.post("/api/v1/driver/auth/login")
def driver_login(body: DriverLogin, request: Request, response: Response):
    ip = request.client.host if request.client else "unknown"
    now_float = time.time()
    recent = [stamp for stamp in driver_login_attempts.get(ip, []) if stamp > now_float - 900]
    if len(recent) >= 10:
        raise HTTPException(429, "Too many login attempts. Try again later.")
    driver_id = body.driver_id.strip().upper()
    driver = db.drivers.find_one({"driver_id": driver_id, "active": {"$ne": False}})
    if not driver or not verify_password(body.password, driver.get("password_hash", "")):
        recent.append(now_float)
        driver_login_attempts[ip] = recent
        db.audit_logs.insert_one({"action": "driver_login_failed", "driver_id": driver_id, "ip": ip, "created_at": datetime.now(timezone.utc)})
        raise HTTPException(401, "Invalid driver ID or password")
    token, _, _ = issue_token(driver_id, "driver", "driver-access", timedelta(hours=8))
    response.set_cookie("tic_driver_access", token, max_age=8 * 3600, httponly=True, secure=settings.cookie_secure,
                        samesite=settings.cookie_samesite, path="/api/v1/driver")
    db.audit_logs.insert_one({"action": "driver_login", "driver_id": driver_id, "ip": ip, "created_at": datetime.now(timezone.utc)})
    return {"driver_id": driver_id, "name": driver.get("name", ""), "role": "driver"}


@router.post("/api/v1/driver/auth/logout")
def driver_logout(response: Response, _: dict = Depends(current_driver)):
    response.delete_cookie("tic_driver_access", path="/api/v1/driver")
    return {"ok": True}


@router.get("/api/v1/driver/trips")
def driver_trips(driver: dict = Depends(current_driver), status: str | None = None):
    query: dict[str, Any] = {"driver_id": driver["driver_id"]}
    if status:
        query["status"] = status
    return {"items": [_jsonable(item) for item in db.trips.find(query).sort("scheduled_start", 1).limit(100)]}


@router.post("/api/v1/driver/location")
async def driver_location(body: GpsUpdate, driver: dict = Depends(current_driver)):
    query = _trip_query(body.trip_id)
    trip = db.trips.find_one({**query, "driver_id": driver["driver_id"], "vehicle_id": body.vehicle_id, "status": {"$in": ["Driver En Route", "Arrived at Pickup", "Started", "In Progress"]}})
    if not trip:
        raise HTTPException(403, "Location updates require this driver's active assigned trip and vehicle")
    timestamp = body.timestamp.astimezone(timezone.utc) if body.timestamp.tzinfo else body.timestamp.replace(tzinfo=timezone.utc)
    now = datetime.now(timezone.utc)
    if timestamp > now + timedelta(seconds=30) or timestamp < now - timedelta(minutes=2):
        raise HTTPException(422, "GPS timestamp must be current and within two minutes")
    last = db.gps_history.find_one({"trip_id": str(trip["_id"])}, sort=[("timestamp", -1)], projection={"timestamp": 1})
    if last and (timestamp - last["timestamp"]).total_seconds() < 3:
        raise HTTPException(429, "GPS updates must be at least three seconds apart")
    point = {"trip_id": str(trip["_id"]), "driver_id": driver["driver_id"], "vehicle_id": body.vehicle_id,
             "latitude": body.latitude, "longitude": body.longitude, "accuracy_m": body.accuracy_m,
             "speed_mps": body.speed_mps, "heading": body.heading, "timestamp": timestamp, "received_at": now}
    db.gps_history.insert_one(point)
    db.trips.update_one({"_id": trip["_id"]}, {"$set": {"last_location": {k: point[k] for k in ("latitude", "longitude", "accuracy_m", "speed_mps", "heading", "timestamp")}, "updated_at": now}})
    event = {"type": "location", **{key: point[key] for key in ("latitude", "longitude", "accuracy_m", "speed_mps", "heading", "timestamp")}, "trip_id": str(trip["_id"])}
    eta_updated = trip.get("eta_updated_at")
    if eta_updated is None or (now - eta_updated).total_seconds() >= 60:
        destination = trip.get("destination")
        if not destination and trip.get("route", {}).get("route_coordinates"):
            destination = trip["route"]["route_coordinates"][-1]
        if isinstance(destination, (list, tuple)) and len(destination) == 2:
            try:
                eta_route = calculate_road_route([(body.longitude, body.latitude), (float(destination[0]), float(destination[1]))], steps=False)
                remaining = eta_route["routes"][0]
                eta = now + timedelta(minutes=remaining["duration_minutes"])
                db.trips.update_one({"_id": trip["_id"], "status": {"$in": ["Driver En Route", "Arrived at Pickup", "Started", "In Progress"]}},
                                    {"$set": {"eta_updated_at": now, "estimated_arrival_at": eta, "remaining_distance_km": remaining["distance_km"]}})
                event.update({"estimated_arrival_at": eta, "remaining_distance_km": remaining["distance_km"]})
            except (RouteProviderError, KeyError, ValueError, TypeError):
                pass
    await trip_connections.publish(str(trip["_id"]), event)
    return {"ok": True, "received_at": now}


@router.patch("/api/v1/driver/trips/{trip_id}/status")
async def driver_trip_status(trip_id: str, body: DriverTripStatus, driver: dict = Depends(current_driver)):
    trip = db.trips.find_one({**_trip_query(trip_id), "driver_id": driver["driver_id"]})
    if not trip:
        raise HTTPException(404, "Trip is not assigned to this driver")
    if body.status not in {"Driver En Route", "Arrived at Pickup", "Started", "In Progress", "Completed"} or body.status not in TRANSITIONS[trip["status"]]:
        raise HTTPException(409, f"Trip cannot move from {trip['status']} to {body.status}")
    now = datetime.now(timezone.utc)
    values: dict[str, Any] = {"status": body.status, "updated_at": now}
    if body.status == "Started": values.update({"start_at": now, "start_odometer_km": body.odometer_km})
    if body.status == "Completed":
        if body.odometer_km is not None and trip.get("start_odometer_km") is not None and body.odometer_km < trip["start_odometer_km"]:
            raise HTTPException(422, "Ending odometer cannot be below the starting odometer")
        values.update({"end_at": now, "end_odometer_km": body.odometer_km, "last_location": None})
        if body.odometer_km is not None and trip.get("start_odometer_km") is not None:
            values["actual_distance_km"] = round(body.odometer_km - trip["start_odometer_km"], 2)
    updated = db.trips.find_one_and_update({"_id": trip["_id"], "status": trip["status"]},
        {"$set": values, "$push": {"history": {"status": body.status, "at": now, "actor": driver["driver_id"]}}}, return_document=ReturnDocument.AFTER)
    if not updated: raise HTTPException(409, "Trip changed; refresh and try again")
    booking_status = "Completed" if body.status == "Completed" else "In Progress" if body.status in {"Started", "In Progress"} else "Confirmed"
    db.bookings.update_one({"reference": trip.get("booking_reference")}, {"$set": {"status": booking_status, "updated_at": now}})
    if body.status == "Started":
        db.tracking_sessions.insert_one({"trip_id": str(trip["_id"]), "booking_reference": trip.get("booking_reference"), "driver_id": driver["driver_id"], "active": True, "started_at": now})
    if body.status == "Completed":
        db.tracking_sessions.update_many({"trip_id": str(trip["_id"]), "active": True}, {"$set": {"active": False, "ended_at": now}})
    await trip_connections.publish(str(trip["_id"]), {"type": "status", "trip_id": str(trip["_id"]), "status": body.status, "at": now})
    db.audit_logs.insert_one({"actor_id": driver["driver_id"], "action": "driver_trip_status_changed", "record_id": str(trip["_id"]), "status": body.status, "created_at": now})
    return _jsonable(updated)


@router.post("/api/v1/staff/trips", status_code=201)
def create_trip(body: TripCreate, staff: dict = Depends(current_staff), _: None = Depends(require_csrf)):
    if not allows(staff["role"], "trips", "create"):
        raise HTTPException(403, "Trip creation permission required")
    start = body.scheduled_start.astimezone(timezone.utc) if body.scheduled_start.tzinfo else body.scheduled_start.replace(tzinfo=timezone.utc)
    end = body.scheduled_end.astimezone(timezone.utc) if body.scheduled_end.tzinfo else body.scheduled_end.replace(tzinfo=timezone.utc)
    if end <= start:
        raise HTTPException(422, "Trip end must be after its start")
    booking = db.bookings.find_one({"reference": body.booking_reference})
    if not booking:
        raise HTTPException(404, "Booking not found")
    if booking.get("trip_id"):
        raise HTTPException(409, "This booking already has a trip")
    now = datetime.now(timezone.utc)
    creation_lock = secrets.token_urlsafe(18)
    locked_booking = db.bookings.find_one_and_update(
        {"_id": booking["_id"], "trip_id": {"$exists": False}, "$or": [{"trip_creation_lock_until": {"$exists": False}}, {"trip_creation_lock_until": {"$lte": now}}]},
        {"$set": {"trip_creation_lock_id": creation_lock, "trip_creation_lock_until": now + timedelta(seconds=30)}}, return_document=ReturnDocument.AFTER)
    if not locked_booking:
        raise HTTPException(409, "A trip is already being created for this booking")
    try:
        locations = []
        for address, coordinate in ((body.pickup_address, body.pickup), (body.destination_address, body.destination)):
            if coordinate is None:
                matches = geocode_place(address, limit=1, near=(25.3176, 83.0060))
                if not matches:
                    raise HTTPException(422, f"Could not locate trip address: {address}")
                locations.append((matches[0]["longitude"], matches[0]["latitude"]))
            else:
                lon, lat = coordinate
                if not (-180 <= lon <= 180 and -90 <= lat <= 90):
                    raise HTTPException(422, "Trip coordinate is outside valid bounds")
                locations.append((lon, lat))
        route_data = body.route or calculate_road_route(locations, steps=True)
        if "routes" in route_data:
            route_data = route_data["routes"][0]
        if not isinstance(route_data.get("route_coordinates"), list) or float(route_data.get("distance_km", 0)) <= 0 or float(route_data.get("duration_minutes", 0)) <= 0:
            raise HTTPException(422, "A valid road route is required to schedule a trip")
    except RouteProviderError as exc:
        db.bookings.update_one({"_id": booking["_id"], "trip_creation_lock_id": creation_lock}, {"$unset": {"trip_creation_lock_id": "", "trip_creation_lock_until": ""}})
        raise HTTPException(503, str(exc)) from exc
    except ValueError as exc:
        db.bookings.update_one({"_id": booking["_id"], "trip_creation_lock_id": creation_lock}, {"$unset": {"trip_creation_lock_id": "", "trip_creation_lock_until": ""}})
        raise HTTPException(422, str(exc)) from exc
    reference = f"TRIP-{now:%y%m%d}-{secrets.token_hex(3).upper()}"
    trip = {"reference": reference, "booking_id": str(booking["_id"]), "booking_reference": booking["reference"],
            "customer": booking.get("customer", {}), "pickup_address": body.pickup_address, "destination_address": body.destination_address,
            "stops": body.stops, "pickup": locations[0], "destination": locations[-1], "route": route_data,
            "planned_distance_km": route_data["distance_km"], "planned_duration_minutes": route_data["duration_minutes"],
            "estimated_fare": body.estimated_fare, "confirmed_fare": None, "scheduled_start": start, "scheduled_end": end,
            "status": "Scheduled", "driver_id": None, "vehicle_id": None, "start_at": None, "end_at": None,
            "start_odometer_km": None, "end_odometer_km": None, "actual_distance_km": None,
            "notes": body.notes, "history": [{"status": "Scheduled", "at": now, "actor": staff["employee_id"]}],
            "created_at": now, "updated_at": now, "created_by": staff["employee_id"]}
    try:
        result = db.trips.insert_one(trip)
        db.bookings.update_one({"_id": booking["_id"], "trip_creation_lock_id": creation_lock},
                               {"$set": {"trip_id": str(result.inserted_id), "status": "Confirmed", "updated_at": now}, "$unset": {"trip_creation_lock_id": "", "trip_creation_lock_until": ""}})
    except Exception:
        db.bookings.update_one({"_id": booking["_id"], "trip_creation_lock_id": creation_lock}, {"$unset": {"trip_creation_lock_id": "", "trip_creation_lock_until": ""}})
        raise
    db.audit_logs.insert_one({"actor_id": staff["employee_id"], "action": "trip_created", "record_id": str(result.inserted_id), "created_at": now})
    return _jsonable({"_id": result.inserted_id, **trip})


@router.post("/api/v1/staff/trips/{trip_id}/assign")
def assign_trip(trip_id: str, body: AssignTrip, staff: dict = Depends(current_staff), _: None = Depends(require_csrf)):
    if not allows(staff["role"], "trips", "assign"):
        raise HTTPException(403, "Trip assignment permission required")
    trip = db.trips.find_one(_trip_query(trip_id))
    if not trip:
        raise HTTPException(404, "Trip not found")
    if trip["status"] not in {"Scheduled", "Assigned"}:
        raise HTTPException(409, "Only a scheduled trip can be assigned or reassigned")
    driver = db.drivers.find_one({"driver_id": body.driver_id, "active": {"$ne": False}, "maintenance_status": {"$nin": ["maintenance", "out_of_service"]}})
    vehicle = db.vehicles.find_one({"vehicle_id": body.vehicle_id, "active": {"$ne": False}, "maintenance_status": {"$nin": ["maintenance", "out_of_service"]}})
    if not driver:
        raise HTTPException(422, "Driver does not exist or is inactive")
    if not vehicle:
        raise HTTPException(422, "Vehicle does not exist or is unavailable")
    if str(driver.get("availability", "available")).casefold() in {"unavailable", "inactive", "on leave", "maintenance"}:
        raise HTTPException(409, "Driver is currently unavailable")
    if str(vehicle.get("availability", "available")).casefold() in {"unavailable", "maintenance", "out of service", "out_of_service"} or str(vehicle.get("maintenance_status", "")).casefold() in {"maintenance", "out of service", "out_of_service"}:
        raise HTTPException(409, "Vehicle is in maintenance or unavailable")
    now = datetime.now(timezone.utc)
    lock_id = secrets.token_urlsafe(18)
    locked_trip_id = trip["_id"]
    if not _reserve_dispatch_resource("trips", "_id", locked_trip_id, lock_id, now):
        raise HTTPException(409, "Trip is being assigned by another dispatcher; refresh and try again")
    vehicle_locked = False
    try:
        trip = db.trips.find_one(_trip_query(trip_id))
        if not trip or trip["status"] not in {"Scheduled", "Assigned"}:
            raise HTTPException(409, "Trip changed during assignment; refresh and try again")
        if not _reserve_dispatch_resource("drivers", "driver_id", body.driver_id, lock_id, now):
            raise HTTPException(409, "Driver is being assigned to another trip; try again")
        if not _reserve_dispatch_resource("vehicles", "vehicle_id", body.vehicle_id, lock_id, now):
            raise HTTPException(409, "Vehicle is being assigned to another trip; try again")
        vehicle_locked = True
        if _availability_conflicts("driver_id", body.driver_id, trip["scheduled_start"], trip["scheduled_end"], trip["_id"], trip.get("booking_reference")):
            raise HTTPException(409, "Driver has an overlapping trip")
        if _availability_conflicts("vehicle_id", body.vehicle_id, trip["scheduled_start"], trip["scheduled_end"], trip["_id"], trip.get("booking_reference")):
            raise HTTPException(409, "Vehicle has an overlapping trip")
        updated = db.trips.find_one_and_update({"_id": trip["_id"], "status": {"$in": ["Scheduled", "Assigned"]}},
            {"$set": {"driver_id": body.driver_id, "vehicle_id": body.vehicle_id, "status": "Assigned", "updated_at": now},
             "$push": {"history": {"status": "Assigned", "at": now, "actor": staff["employee_id"], "driver_id": body.driver_id, "vehicle_id": body.vehicle_id}}}, return_document=ReturnDocument.AFTER)
        if not updated:
            raise HTTPException(409, "Trip changed during assignment; refresh and try again")
    finally:
        if vehicle_locked:
            _release_dispatch_resource("vehicles", "vehicle_id", body.vehicle_id, lock_id)
        _release_dispatch_resource("drivers", "driver_id", body.driver_id, lock_id)
        _release_dispatch_resource("trips", "_id", locked_trip_id, lock_id)
    db.audit_logs.insert_one({"actor_id": staff["employee_id"], "action": "trip_assigned", "record_id": str(trip["_id"]), "created_at": now})
    return _jsonable(updated)


@router.patch("/api/v1/staff/trips/{trip_id}/route")
def update_trip_route(trip_id: str, body: RouteUpdate, staff: dict = Depends(current_staff), _: None = Depends(require_csrf)):
    if not allows(staff["role"], "trips", "update"):
        raise HTTPException(403, "Trip update permission required")
    route_data = body.route
    geometry = route_data.get("route_coordinates")
    if not isinstance(geometry, list) or len(geometry) < 2 or len(geometry) > 25000:
        raise HTTPException(422, "Route geometry must contain between 2 and 25,000 coordinates")
    for point in geometry:
        if not isinstance(point, (list, tuple)) or len(point) != 2 or not (-180 <= float(point[0]) <= 180 and -90 <= float(point[1]) <= 90):
            raise HTTPException(422, "Route geometry contains invalid coordinates")
    if float(route_data.get("distance_km", 0)) <= 0 or float(route_data.get("duration_minutes", 0)) <= 0:
        raise HTTPException(422, "Route distance and duration must be positive")
    trip = db.trips.find_one_and_update(_trip_query(trip_id), {"$set": {"route": route_data, "planned_distance_km": float(route_data["distance_km"]),
        "planned_duration_minutes": int(route_data["duration_minutes"]), "updated_at": datetime.now(timezone.utc)},
        "$push": {"history": {"status": "Route Updated", "at": datetime.now(timezone.utc), "actor": staff["employee_id"]}}}, return_document=ReturnDocument.AFTER)
    if not trip: raise HTTPException(404, "Trip not found")
    return _jsonable(trip)


@router.patch("/api/v1/staff/trips/{trip_id}/fare")
def set_final_fare(trip_id: str, body: FinalFare, staff: dict = Depends(current_staff), _: None = Depends(require_csrf)):
    if staff["role"] not in {"super-admin", "admin", "accounts-manager"}:
        raise HTTPException(403, "Final fare approval permission required")
    trip = db.trips.find_one(_trip_query(trip_id))
    if not trip: raise HTTPException(404, "Trip not found")
    if trip["status"] != "Completed": raise HTTPException(409, "Final fare can be recorded after trip completion")
    now = datetime.now(timezone.utc)
    updated = db.trips.find_one_and_update({"_id": trip["_id"], "status": "Completed"},
        {"$set": {"confirmed_fare": body.amount, "fare_note": body.note, "fare_confirmed_by": staff["employee_id"], "fare_confirmed_at": now}}, return_document=ReturnDocument.AFTER)
    db.audit_logs.insert_one({"actor_id": staff["employee_id"], "action": "trip_final_fare_recorded", "record_id": str(trip["_id"]), "amount": body.amount, "created_at": now})
    return _jsonable(updated)


@router.patch("/api/v1/staff/trips/{trip_id}/status")
async def change_trip_status(trip_id: str, body: TripStatusBody, staff: dict = Depends(current_staff), _: None = Depends(require_csrf)):
    if not allows(staff["role"], "trips", "update"):
        raise HTTPException(403, "Trip update permission required")
    trip = db.trips.find_one(_trip_query(trip_id))
    if not trip:
        raise HTTPException(404, "Trip not found")
    if body.status not in TRIP_STATUSES or body.status not in TRANSITIONS[trip["status"]]:
        raise HTTPException(409, f"Trip cannot move from {trip['status']} to {body.status}")
    now = datetime.now(timezone.utc)
    values: dict[str, Any] = {"status": body.status, "updated_at": now}
    if body.status == "Started":
        values["start_at"] = now
        values["start_odometer_km"] = body.odometer_km
    if body.status == "Completed":
        if body.odometer_km is not None and trip.get("start_odometer_km") is not None and body.odometer_km < trip["start_odometer_km"]:
            raise HTTPException(422, "Ending odometer cannot be below the starting odometer")
        values["end_at"] = now
        values["end_odometer_km"] = body.odometer_km
        if body.odometer_km is not None and trip.get("start_odometer_km") is not None:
            values["actual_distance_km"] = round(body.odometer_km - trip["start_odometer_km"], 2)
        values["last_location"] = None
    updated = db.trips.find_one_and_update({"_id": trip["_id"], "status": trip["status"]},
        {"$set": values, "$push": {"history": {"status": body.status, "at": now, "actor": staff["employee_id"], "note": body.note}}}, return_document=ReturnDocument.AFTER)
    if not updated:
        raise HTTPException(409, "Trip changed; refresh and try again")
    booking_status = "Completed" if body.status == "Completed" else "Cancelled" if body.status == "Cancelled" else "In Progress" if body.status in {"Started", "In Progress"} else "Confirmed"
    db.bookings.update_one({"reference": trip.get("booking_reference")}, {"$set": {"status": booking_status, "updated_at": now}})
    if body.status == "Started":
        db.tracking_sessions.insert_one({"trip_id": str(trip["_id"]), "booking_reference": trip.get("booking_reference"), "driver_id": trip.get("driver_id"), "active": True, "started_at": now})
    if body.status in {"Completed", "Cancelled"}:
        db.tracking_sessions.update_many({"trip_id": str(trip["_id"]), "active": True}, {"$set": {"active": False, "ended_at": now}})
    await_event = {"type": "status", "trip_id": str(trip["_id"]), "status": body.status, "at": now}
    await trip_connections.publish(str(trip["_id"]), await_event)
    db.audit_logs.insert_one({"actor_id": staff["employee_id"], "action": "trip_status_changed", "record_id": str(trip["_id"]), "status": body.status, "created_at": now})
    return _jsonable(updated)


@router.get("/api/v1/staff/map/active-trips")
def active_trips(staff: dict = Depends(current_staff)):
    if not allows(staff["role"], "trips", "read"):
        raise HTTPException(403, "Operations map access denied")
    query: dict[str, Any] = {"status": {"$in": ["Driver En Route", "Arrived at Pickup", "Started", "In Progress"]}}
    if staff["role"] == "employee":
        query["assigned_employee_id"] = staff["employee_id"]
    return {"items": [_jsonable(x) for x in db.trips.find(query).sort("scheduled_start", 1).limit(500)]}


@router.get("/api/v1/staff/map/vehicles")
def map_vehicles(staff: dict = Depends(current_staff)):
    if not allows(staff["role"], "vehicles", "read"):
        raise HTTPException(403, "Vehicle map access denied")
    now = datetime.now(timezone.utc)
    query = {"last_location.timestamp": {"$gte": now - timedelta(minutes=2)}, "status": {"$in": list(ACTIVE_STATUSES)}}
    return {"items": [_jsonable(x) for x in db.trips.find(query, {"vehicle_id": 1, "driver_id": 1, "last_location": 1, "status": 1, "reference": 1})]}


@router.get("/api/v1/staff/map/drivers")
def map_drivers(staff: dict = Depends(current_staff)):
    if not allows(staff["role"], "drivers", "read"):
        raise HTTPException(403, "Driver map access denied")
    return {"items": [_jsonable(x) for x in db.trips.find({"status": {"$in": ["Driver En Route", "Arrived at Pickup", "Started", "In Progress"]}, "last_location": {"$ne": None}}, {"driver_id": 1, "vehicle_id": 1, "last_location": 1, "status": 1, "reference": 1})]}


@router.get("/api/v1/staff/map/upcoming-trips")
def upcoming_trips(staff: dict = Depends(current_staff), limit: int = Query(100, ge=1, le=500)):
    if not allows(staff["role"], "trips", "read"):
        raise HTTPException(403, "Trip map access denied")
    query: dict[str, Any] = {"status": {"$in": ["Scheduled", "Assigned"]}, "scheduled_start": {"$gte": datetime.now(timezone.utc)}}
    if staff["role"] == "employee": query["assigned_employee_id"] = staff["employee_id"]
    return {"items": [_jsonable(x) for x in db.trips.find(query).sort("scheduled_start", 1).limit(limit)]}


@router.get("/api/v1/staff/map/trip/{trip_id}")
def map_trip(trip_id: str, staff: dict = Depends(current_staff)):
    trip = db.trips.find_one(_trip_query(trip_id))
    if not trip: raise HTTPException(404, "Trip not found")
    _staff_trip_scope(staff, trip)
    return _jsonable(trip)


@router.get("/api/v1/staff/map/route-history/{trip_id}")
def route_history(trip_id: str, staff: dict = Depends(current_staff), limit: int = Query(5000, ge=1, le=20000)):
    trip = db.trips.find_one(_trip_query(trip_id))
    if not trip: raise HTTPException(404, "Trip not found")
    _staff_trip_scope(staff, trip)
    points = [_jsonable(point) for point in db.gps_history.find({"trip_id": str(trip["_id"])}).sort("timestamp", 1).limit(limit)]
    return {"trip_id": str(trip["_id"]), "planned_route": trip.get("route"), "gps_history": points}


@router.get("/api/v1/staff/fares/config")
def get_fare_config(staff: dict = Depends(current_staff)):
    if not allows(staff["role"], "fare_config", "read"):
        raise HTTPException(403, "Fare configuration access denied")
    return db.settings.find_one({"_id": "fare_config"}, {"_id": 0}) or fare_defaults


@router.put("/api/v1/staff/fares/config")
def set_fare_config(body: FareConfig, staff: dict = Depends(current_staff), _: None = Depends(require_csrf)):
    if staff["role"] != "super-admin":
        raise HTTPException(403, "Only the super admin can change fare configuration")
    value = {**body.model_dump(), "currency": "INR", "updated_at": datetime.now(timezone.utc), "updated_by": staff["employee_id"]}
    db.settings.update_one({"_id": "fare_config"}, {"$set": value}, upsert=True)
    db.audit_logs.insert_one({"actor_id": staff["employee_id"], "action": "fare_config_updated", "created_at": datetime.now(timezone.utc)})
    return value


@router.post("/api/v1/fares/estimate")
def estimate_fare(body: FareEstimate):
    config = db.settings.find_one({"_id": "fare_config"}, {"_id": 0})
    if not config or config.get("base_fare") is None or config.get("per_km") is None:
        raise HTTPException(503, "TIC fare rates have not been configured by the administrator.")
    billed_km = max(body.distance_km, float(config.get("minimum_km", 0)))
    distance_charge = billed_km * float(config["per_km"])
    before_discount = float(config["base_fare"]) + distance_charge + float(config.get("driver_allowance", 0)) + body.waiting_hours * float(config.get("waiting_per_hour", 0)) + body.stops * float(config.get("per_additional_stop", 0))
    tolls = 0 if config.get("tolls_included") else body.tolls
    parking = 0 if config.get("parking_included") else body.parking
    discount = min(before_discount, float(config.get("discount_flat", 0)))
    taxable = max(0, before_discount - discount)
    tax = taxable * float(config.get("tax_percent", 0)) / 100
    return {"currency": "INR", "distance_km": body.distance_km, "billed_km": billed_km, "base_fare": config["base_fare"], "distance_charge": round(distance_charge, 2),
            "driver_allowance": config.get("driver_allowance", 0), "waiting_charge": round(body.waiting_hours * float(config.get("waiting_per_hour", 0)), 2),
            "stop_charge": round(body.stops * float(config.get("per_additional_stop", 0)), 2), "tolls": tolls, "parking": parking,
            "discount": discount, "tax": round(tax, 2), "estimated_total": round(taxable + tolls + parking + tax, 2), "is_estimate": True}


@router.websocket("/ws/trips/{trip_id}")
async def trip_socket(socket: WebSocket, trip_id: str, tracking_token: str | None = None):
    trip = db.trips.find_one(_trip_query(trip_id))
    if not trip:
        await socket.close(code=4404, reason="Trip not found")
        return
    authorized = False
    staff_token = socket.cookies.get("tic_access", "")
    driver_token = socket.cookies.get("tic_driver_access", "")
    try:
        if staff_token:
            claims = decode_token(staff_token, "access")
            staff = db.employees.find_one({"employee_id": claims["sub"], "active": True})
            authorized = bool(staff and allows(staff["role"], "trips", "read") and (staff["role"] != "employee" or trip.get("assigned_employee_id") == staff["employee_id"]))
        elif driver_token:
            claims = decode_token(driver_token, "driver-access")
            authorized = trip.get("driver_id") == claims["sub"]
        elif tracking_token:
            claims = decode_token(tracking_token, "trip-track")
            authorized = claims.get("sub") == trip.get("booking_reference") and trip.get("status") in ACTIVE_STATUSES
    except (jwt.InvalidTokenError, RuntimeError):
        authorized = False
    if not authorized:
        await socket.close(code=4403, reason="Trip tracking access denied")
        return
    await trip_connections.add(str(trip["_id"]), socket)
    try:
        await socket.send_json({"type": "snapshot", "trip_id": str(trip["_id"]), "status": trip["status"], "route": trip.get("route"), "location": trip.get("last_location")})
        while True:
            await socket.receive_text()
    except WebSocketDisconnect:
        pass
    finally:
        trip_connections.remove(str(trip["_id"]), socket)
