from datetime import datetime, timedelta, timezone
import secrets
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, EmailStr, Field
from ..database import db
from ..dependencies import current_staff, require_csrf
from ..core.permissions import allows
from ..core.security import issue_token

router = APIRouter(prefix="/api/v1/bookings", tags=["bookings"])
website_router = APIRouter(tags=["public booking"])
STATUSES = {"New", "Pending", "Contacted", "Quotation Sent", "Confirmed", "In Progress", "Completed", "Cancelled"}


class BookingCreate(BaseModel):
    customer_name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=7, max_length=30)
    email: EmailStr
    service_category: str = Field(min_length=2, max_length=100)
    pickup_location: str = Field(min_length=2, max_length=200)
    destination: str = Field(min_length=2, max_length=200)
    travel_date: str
    return_date: str | None = None
    pickup_time: str | None = None
    passenger_count: int = Field(ge=1, le=60)
    vehicle_preference: str | None = None
    customer_notes: str = Field(default="", max_length=2000)
    pickup_coordinates: tuple[float, float] | None = None
    destination_coordinates: tuple[float, float] | None = None
    intermediate_stops: list[str] = Field(default_factory=list, max_length=10)
    route: dict | None = None
    estimated_fare: float | None = Field(default=None, ge=0)


class WebsiteBookingCreate(BaseModel):
    customerName: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=7, max_length=30)
    email: EmailStr
    serviceType: str = Field(min_length=2, max_length=100)
    pickupLocation: str = Field(min_length=2, max_length=200)
    destination: str = Field(min_length=2, max_length=200)
    journeyDate: str
    returnDate: str = ""
    passengerCount: int = Field(ge=1, le=60)
    vehiclePreference: str = Field(min_length=1, max_length=120)
    additionalRequirements: str = Field(default="", max_length=2000)


class StatusChange(BaseModel):
    status: str


class Assignment(BaseModel):
    employee_id: str | None = None
    vehicle_id: str | None = None
    driver_id: str | None = None


class NoteBody(BaseModel):
    note: str = Field(min_length=1, max_length=3000)


def serialize(doc: dict) -> dict:
    doc = dict(doc)
    doc["id"] = str(doc.pop("_id"))
    return doc


@router.post("", status_code=201)
def create_booking(body: BookingCreate):
    now = datetime.now(timezone.utc)
    reference = f"TIC-{now:%y%m%d}-{secrets.token_hex(3).upper()}"
    doc = {"reference": reference, "customer": {"name": body.customer_name, "phone": body.phone, "email": str(body.email)},
           **body.model_dump(exclude={"customer_name", "phone", "email"}), "status": "New", "created_at": now,
           "updated_at": now, "history": [{"at": now, "actor": "public", "action": "booking_enquiry_created", "status": "New"}],
           "internal_notes": []}
    result = db.bookings.insert_one(doc)
    tracking_token, _, _ = issue_token(reference, "customer", "trip-track", timedelta(days=30))
    return {"id": str(result.inserted_id), "reference": reference, "status": "New", "created_at": now, "tracking_token": tracking_token}


@website_router.post("/enquiries/booking", status_code=201)
def website_booking(body: WebsiteBookingCreate):
    now = datetime.now(timezone.utc)
    reference = f"TIC-{now:%y%m%d}-{secrets.token_hex(3).upper()}"
    doc = {"reference": reference, "customer": {"name": body.customerName.strip(), "phone": body.phone.strip(), "email": str(body.email).lower()},
           "service_category": body.serviceType, "pickup_location": body.pickupLocation, "destination": body.destination,
           "travel_date": body.journeyDate, "return_date": body.returnDate, "passenger_count": body.passengerCount,
           "vehicle_preference": body.vehiclePreference, "customer_notes": body.additionalRequirements, "status": "New",
           "created_at": now, "updated_at": now, "history": [{"at": now, "actor": "public", "action": "booking_enquiry_created", "status": "New"}], "internal_notes": []}
    result = db.bookings.insert_one(doc)
    tracking_token, _, _ = issue_token(reference, "customer", "trip-track", timedelta(days=30))
    return {"id": str(result.inserted_id), "reference": reference, "status": "New", "created_at": now, "tracking_token": tracking_token}


@router.get("")
def list_bookings(staff: dict = Depends(current_staff), status: str | None = None, search: str | None = None,
                  skip: int = Query(0, ge=0), limit: int = Query(50, ge=1, le=200)):
    if not allows(staff["role"], "bookings", "read"):
        raise HTTPException(403, "Booking access denied")
    query: dict = {}
    if staff["role"] == "employee":
        query["assigned_employee_id"] = staff["employee_id"]
    if status:
        query["status"] = status
    if search:
        query["$or"] = [{"reference": {"$regex": search, "$options": "i"}}, {"customer.name": {"$regex": search, "$options": "i"}}, {"customer.phone": {"$regex": search, "$options": "i"}}]
    total = db.bookings.count_documents(query)
    items = [serialize(x) for x in db.bookings.find(query).sort("created_at", -1).skip(skip).limit(limit)]
    return {"items": items, "total": total, "skip": skip, "limit": limit}


@router.get("/{booking_id}")
def get_booking(booking_id: str, staff: dict = Depends(current_staff)):
    query = {"reference": booking_id}
    if ObjectId.is_valid(booking_id):
        query = {"_id": ObjectId(booking_id)}
    if staff["role"] == "employee":
        query["assigned_employee_id"] = staff["employee_id"]
    doc = db.bookings.find_one(query)
    if not doc:
        raise HTTPException(404, "Booking not found")
    return serialize(doc)


@router.patch("/{booking_id}/status")
def change_status(booking_id: str, body: StatusChange, staff: dict = Depends(current_staff), _: None = Depends(require_csrf)):
    if not allows(staff["role"], "bookings", "update") or body.status not in STATUSES:
        raise HTTPException(403 if body.status in STATUSES else 422, "Status change not allowed")
    query = {"reference": booking_id}
    if ObjectId.is_valid(booking_id):
        query = {"_id": ObjectId(booking_id)}
    if staff["role"] == "employee":
        query["assigned_employee_id"] = staff["employee_id"]
    now = datetime.now(timezone.utc)
    result = db.bookings.find_one_and_update(query, {"$set": {"status": body.status, "updated_at": now}, "$push": {"history": {"at": now, "actor": staff["employee_id"], "action": "status_changed", "status": body.status}}}, return_document=True)
    if not result:
        raise HTTPException(404, "Booking not found or not assigned to you")
    return serialize(result)


@router.post("/{booking_id}/assign")
def assign_booking(booking_id: str, body: Assignment, staff: dict = Depends(current_staff), _: None = Depends(require_csrf)):
    if not allows(staff["role"], "bookings", "assign"):
        raise HTTPException(403, "Assignment permission required")
    if body.driver_id or body.vehicle_id:
        raise HTTPException(409, "Drivers and vehicles are assigned on a scheduled trip so availability and maintenance can be checked.")
    for collection, key in (("employees", "employee_id"), ("vehicles", "vehicle_id"), ("drivers", "driver_id")):
        value = getattr(body, key)
        if value and not db[collection].find_one({key: value, "active": {"$ne": False}}):
            raise HTTPException(422, f"Unknown or inactive {key.replace('_', ' ')}")
    query = {"reference": booking_id}
    if ObjectId.is_valid(booking_id): query = {"_id": ObjectId(booking_id)}
    now = datetime.now(timezone.utc)
    result = db.bookings.find_one_and_update(query, {"$set": {**body.model_dump(exclude_none=True), "updated_at": now}, "$push": {"history": {"at": now, "actor": staff["employee_id"], "action": "assignment_updated"}}}, return_document=True)
    if not result: raise HTTPException(404, "Booking not found")
    return serialize(result)


@router.post("/{booking_id}/notes")
def add_internal_note(booking_id: str, body: NoteBody, staff: dict = Depends(current_staff), _: None = Depends(require_csrf)):
    if not allows(staff["role"], "bookings", "update"):
        raise HTTPException(403, "Booking update permission required")
    query = {"reference": booking_id}
    if ObjectId.is_valid(booking_id): query = {"_id": ObjectId(booking_id)}
    now = datetime.now(timezone.utc)
    result = db.bookings.update_one(query, {"$push": {"internal_notes": {"note": body.note, "actor": staff["employee_id"], "at": now}}, "$set": {"updated_at": now}})
    if not result.matched_count: raise HTTPException(404, "Booking not found")
    db.audit_logs.insert_one({"employee_id": staff["employee_id"], "action": "booking_internal_note_added", "record_id": booking_id, "created_at": now})
    return {"ok": True}
