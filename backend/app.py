import hashlib
import hmac
import json
import logging
import os
import re
import secrets
import hashlib as crypto_hash
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request as UrlRequest, urlopen
from uuid import uuid4

from fastapi import Depends, FastAPI, File, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, EmailStr, Field
from pymongo import MongoClient
from pymongo.errors import PyMongoError
from route_service import RouteProviderError, geocode as osm_geocode, optimize as osm_optimize, reverse_geocode, route as osm_route

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"), format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("tic-api")
MONGO_URL = os.getenv("MONGO_URL") or os.environ["MONGODB_URI"]
SESSION_SECRET = os.environ["SESSION_SECRET"].encode()
ADMIN_USERS = json.loads(os.environ["ADMIN_USERS"])
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", "/data/uploads"))
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_BYTES", str(10 * 1024 * 1024)))
ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp", "application/pdf"}
client = MongoClient(MONGO_URL, serverSelectionTimeoutMS=3000)
db = client[os.getenv("MONGO_DATABASE", "tic")]
db.enquiries.create_index("created_at")
db.audit.create_index("created_at")
login_attempts: dict[str, list[float]] = {}

app = FastAPI(title="TIC self-hosted API", docs_url=None, redoc_url=None)
frontend_origins = [
    origin.strip().rstrip("/")
    for origin in os.getenv("FRONTEND_ORIGINS", "").split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=frontend_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)


class Booking(BaseModel):
    customerName: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=10, max_length=30)
    email: EmailStr
    serviceType: str = Field(min_length=1, max_length=100)
    pickupLocation: str = Field(min_length=2, max_length=200)
    destination: str = Field(min_length=2, max_length=200)
    journeyDate: str
    returnDate: str = ""
    passengerCount: int = Field(ge=1, le=60)
    vehiclePreference: str = Field(min_length=1, max_length=120)
    additionalRequirements: str = Field(default="", max_length=1000)


class Contact(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=10, max_length=30)
    email: EmailStr
    subject: str = Field(min_length=3, max_length=160)
    message: str = Field(min_length=10, max_length=4000)


class Hotel(BaseModel):
    guestName: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=10, max_length=30)
    email: EmailStr
    city: str = Field(min_length=2, max_length=100)
    checkIn: str
    checkOut: str
    rooms: int = Field(ge=1, le=30)
    category: str = Field(min_length=1, max_length=120)
    notes: str = Field(default="", max_length=1000)


class PackageEnquiry(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=10, max_length=30)
    travelDate: str
    travelers: int = Field(ge=1, le=60)
    notes: str = Field(default="", max_length=1000)
    package: str = Field(default="", max_length=160)


class Login(BaseModel):
    username: str = Field(min_length=1, max_length=80)
    password: str = Field(min_length=1, max_length=256)


class RoutePreview(BaseModel):
    pickup: str = Field(min_length=2, max_length=200)
    destination: str = Field(min_length=2, max_length=200)
    stops: list[str] = Field(default_factory=list, max_length=10)


class TextRouteOptimize(BaseModel):
    locations: list[str] = Field(min_length=2, max_length=12)
    preserve_order: bool = False


def now() -> datetime:
    return datetime.now(timezone.utc)


def save_enquiry(kind: str, values: dict[str, Any]) -> str:
    ref = f"{kind[:3].upper()}-{now():%y%m%d}-{secrets.randbelow(9000) + 1000}"
    db.enquiries.insert_one({"reference": ref, "kind": kind, "status": "new", "data": values, "created_at": now()})
    log.info("enquiry_saved kind=%s reference=%s", kind, ref)
    return ref


def session_token(username: str, role: str) -> str:
    payload = f"{username}|{role}|{int(time.time()) + 8 * 3600}"
    sig = hmac.new(SESSION_SECRET, payload.encode(), hashlib.sha256).hexdigest()
    return f"{payload}|{sig}"


def password_matches(password: str, encoded: str) -> bool:
    try:
        scheme, rounds, salt, digest = encoded.split(":", 3)
        if scheme != "pbkdf2":
            return False
        calculated = crypto_hash.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), int(rounds)).hex()
        return hmac.compare_digest(calculated, digest)
    except (ValueError, TypeError):
        return False


def get_admin(request: Request, roles: set[str] | None = None) -> dict[str, str]:
    raw = request.cookies.get("tic_admin") or ""
    try:
        username, role, expires, signature = raw.rsplit("|", 3)
        payload = f"{username}|{role}|{expires}"
        expected = hmac.new(SESSION_SECRET, payload.encode(), hashlib.sha256).hexdigest()
        if int(expires) < int(time.time()) or not hmac.compare_digest(signature, expected):
            raise ValueError("expired or invalid")
        if username not in ADMIN_USERS or ADMIN_USERS[username]["role"] != role:
            raise ValueError("unknown user")
        if roles and role not in roles:
            raise HTTPException(403, "Insufficient role")
        return {"username": username, "role": role}
    except HTTPException:
        raise
    except (ValueError, KeyError):
        raise HTTPException(401, "Authentication required")


@app.get("/health")
def health():
    try:
        client.admin.command("ping")
        return {"status": "ok", "database": "ok"}
    except PyMongoError:
        raise HTTPException(503, "Database unavailable")


route_attempts: dict[str, list[float]] = {}
KNOWN_ROUTE_POINTS: tuple[tuple[tuple[str, ...], tuple[float, float]], ...] = (
    (("varanasi airport", "lal bahadur shastri international", "(vns)"), (82.8593, 25.4524)),
    (("varanasi cantt", "varanasi junction", "(bsb)"), (82.9873, 25.3301)),
    (("banaras station", "(bsbs)"), (82.9591, 25.2862)),
    (("ddu junction", "mughalsarai"), (83.1191, 25.2814)),
    (("varanasi hotel", "varanasi residence", "local sightseeing"), (83.0060, 25.3176)),
    (("sarnath",), (83.0257, 25.3811)),
    (("ayodhya airport", "ayodhya station", "ayodhya"), (82.2040, 26.7990)),
    (("prayagraj airport", "prayagraj station", "prayagraj"), (81.8463, 25.4358)),
    (("lucknow airport", "(lko)"), (80.8893, 26.7606)),
    (("lucknow",), (80.9462, 26.8467)),
    (("bodh gaya",), (84.9913, 24.6951)),
    (("chitrakoot",), (80.8500, 25.2000)),
    (("agra",), (78.0081, 27.1767)),
    (("mathura", "vrindavan"), (77.6737, 27.4924)),
)


def known_route_point(place: str) -> list[float] | None:
    normalized = place.strip().casefold()
    for terms, point in KNOWN_ROUTE_POINTS:
        if any(term in normalized for term in terms):
            return [point[0], point[1]]
    return None


@app.post("/routes/preview")
@app.post("/api/v1/maps/routes/preview")
def route_preview(body: RoutePreview, request: Request):
    ip = request.client.host if request.client else "unknown"
    current = time.time()
    recent = [stamp for stamp in route_attempts.get(ip, []) if stamp > current - 60]
    if len(recent) >= 6:
        raise HTTPException(429, "Please wait a moment before calculating another route.")
    recent.append(current)
    route_attempts[ip] = recent

    try:
        origin = known_route_point(body.pickup)
        destination = known_route_point(body.destination)
        if origin is None:
            found = osm_geocode(body.pickup.strip(), limit=1, near=(25.3176, 83.0060))
            if not found:
                raise HTTPException(422, f"Could not find a road location for: {body.pickup}")
            origin = [found[0]["longitude"], found[0]["latitude"]]
        if destination is None:
            found = osm_geocode(body.destination.strip(), limit=1, near=(25.3176, 83.0060))
            if not found:
                raise HTTPException(422, f"Could not find a road location for: {body.destination}")
            destination = [found[0]["longitude"], found[0]["latitude"]]
        points = [(origin[0], origin[1])]
        for stop in body.stops:
            point = known_route_point(stop)
            if point is None:
                found = osm_geocode(stop.strip(), limit=1, near=(25.3176, 83.0060))
                if not found:
                    raise HTTPException(422, f"Could not find a road location for: {stop}")
                point = [found[0]["longitude"], found[0]["latitude"]]
            points.append((point[0], point[1]))
        points.append((destination[0], destination[1]))
        route_result = osm_route(points, alternatives=True, steps=True)
    except RouteProviderError as error:
        log.warning("osm_route_preview_unavailable error=%s", str(error))
        raise HTTPException(503, str(error)) from error
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
    item = route_result["routes"][0]
    return {
        "distance_km": item["distance_km"],
        "duration_minutes": item["duration_minutes"],
        "route_coordinates": item["route_coordinates"],
        "instructions": item["instructions"],
        "alternatives": route_result["routes"][1:],
        "provider": route_result["provider"],
    }


@app.get("/api/v1/maps/search")
@app.get("/api/v1/maps/geocode")
def map_search(query: str = Query(min_length=2, max_length=200), limit: int = Query(5, ge=1, le=5)):
    try:
        return {"items": osm_geocode(query, limit=limit, near=(25.3176, 83.0060)), "provider": "openstreetmap-nominatim"}
    except RouteProviderError as error:
        raise HTTPException(503, str(error)) from error


@app.get("/api/v1/maps/reverse-geocode")
def map_reverse_geocode(latitude: float = Query(ge=-90, le=90), longitude: float = Query(ge=-180, le=180)):
    try:
        return reverse_geocode(latitude, longitude)
    except (RouteProviderError, ValueError) as error:
        raise HTTPException(503, str(error)) from error


@app.post("/api/v1/maps/route")
@app.post("/api/v1/maps/route/alternatives")
def map_route(body: RoutePreview):
    labels = [body.pickup, *body.stops, body.destination]
    try:
        points = []
        for label in labels:
            point = known_route_point(label)
            if point is None:
                matches = osm_geocode(label, limit=1, near=(25.3176, 83.0060))
                if not matches:
                    raise HTTPException(422, f"Could not find a road location for: {label}")
                point = [matches[0]["longitude"], matches[0]["latitude"]]
            points.append((point[0], point[1]))
        return osm_route(points, alternatives=True, steps=True)
    except RouteProviderError as error:
        raise HTTPException(503, str(error)) from error
    except ValueError as error:
        raise HTTPException(422, str(error)) from error


@app.post("/api/v1/maps/optimize")
def map_optimize(body: TextRouteOptimize):
    try:
        points = []
        for label in body.locations:
            point = known_route_point(label)
            if point is None:
                matches = osm_geocode(label, limit=1, near=(25.3176, 83.0060))
                if not matches:
                    raise HTTPException(422, f"Could not find a road location for: {label}")
                point = [matches[0]["longitude"], matches[0]["latitude"]]
            points.append((point[0], point[1]))
        return osm_optimize(points, preserve_order=body.preserve_order)
    except RouteProviderError as error:
        raise HTTPException(503, str(error)) from error
    except ValueError as error:
        raise HTTPException(422, str(error)) from error


@app.post("/enquiries/booking", status_code=201)
def booking(body: Booking):
    return {"reference": save_enquiry("booking", body.model_dump())}


@app.post("/enquiries/contact", status_code=201)
def contact(body: Contact):
    return {"reference": save_enquiry("contact", body.model_dump())}


@app.post("/enquiries/hotel", status_code=201)
def hotel(body: Hotel):
    if body.checkOut < body.checkIn:
        raise HTTPException(422, "Check-out must be on or after check-in")
    return {"reference": save_enquiry("hotel", body.model_dump())}


@app.post("/enquiries/package", status_code=201)
def package(body: PackageEnquiry):
    return {"reference": save_enquiry("package", body.model_dump())}


@app.post("/uploads", status_code=201)
async def upload(file: UploadFile = File(...)):
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(415, "Only JPEG, PNG, WebP, and PDF files are accepted")
    content = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "File exceeds upload limit")
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in {".jpg", ".jpeg", ".png", ".webp", ".pdf"}:
        raise HTTPException(415, "Unsupported file extension")
    safe_name = f"{uuid4().hex}{suffix}"
    (UPLOAD_DIR / safe_name).write_bytes(content)
    log.info("upload_saved name=%s bytes=%d", safe_name, len(content))
    return {"id": safe_name, "filename": re.sub(r"[^\w. -]", "", file.filename or safe_name)[:180]}


@app.post("/admin/login")
def login(body: Login, request: Request):
    ip = request.client.host if request.client else "unknown"
    attempts = [t for t in login_attempts.get(ip, []) if t > time.time() - 900]
    login_attempts[ip] = attempts
    if len(attempts) >= 5:
        raise HTTPException(429, "Too many login attempts; try again later")
    record = ADMIN_USERS.get(body.username)
    if not record or not password_matches(body.password, record["password"]):
        attempts.append(time.time())
        login_attempts[ip] = attempts
        db.audit.insert_one({"action": "login_failed", "actor": body.username[:80], "ip": ip, "created_at": now()})
        raise HTTPException(401, "Invalid credentials")
    role = record["role"]
    db.audit.insert_one({"action": "login", "actor": body.username, "role": role, "ip": ip, "created_at": now()})
    response = JSONResponse({"username": body.username, "role": role})
    response.set_cookie("tic_admin", session_token(body.username, role), httponly=True, secure=True, samesite=os.getenv("COOKIE_SAMESITE", "none").lower(), max_age=28800, path="/admin")
    return response


@app.post("/admin/logout")
def logout(request: Request):
    admin = get_admin(request)
    db.audit.insert_one({"action": "logout", "actor": admin["username"], "role": admin["role"], "created_at": now()})
    response = JSONResponse({"ok": True})
    response.delete_cookie("tic_admin", path="/admin", secure=True, httponly=True, samesite=os.getenv("COOKIE_SAMESITE", "none").lower())
    return response


@app.get("/admin/me")
def admin_me(admin=Depends(get_admin)):
    return admin


@app.get("/admin/enquiries")
def list_enquiries(admin=Depends(get_admin)):
    if admin["role"] not in {"admin", "manager", "viewer"}:
        raise HTTPException(403, "Insufficient role")
    db.audit.insert_one({"action": "enquiries_read", "actor": admin["username"], "role": admin["role"], "created_at": now()})
    items = db.enquiries.find({}, {"_id": 0}).sort("created_at", -1).limit(200)
    return [{**item, "created_at": item["created_at"].isoformat()} for item in items]


@app.get("/admin/audit")
def audit_log(admin=Depends(get_admin)):
    if admin["role"] != "admin":
        raise HTTPException(403, "Administrator role required")
    db.audit.insert_one({"action": "audit_read", "actor": admin["username"], "role": admin["role"], "created_at": now()})
    items = db.audit.find({}, {"_id": 0}).sort("created_at", -1).limit(500)
    return [{**item, "created_at": item["created_at"].isoformat()} for item in items]


@app.exception_handler(PyMongoError)
def mongo_error(request: Request, exc: PyMongoError):
    log.exception("database_operation_failed path=%s", request.url.path)
    return JSONResponse(status_code=503, content={"detail": "Storage temporarily unavailable"})
