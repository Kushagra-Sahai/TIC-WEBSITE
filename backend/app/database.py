import os
from pymongo import ASCENDING, DESCENDING, MongoClient
from pymongo.database import Database
from .config import settings

client = MongoClient(settings.mongo_url, serverSelectionTimeoutMS=5000, tz_aware=True)
db: Database = client[settings.mongo_database]


def ensure_indexes() -> None:
    db.employees.create_index([("employee_id", ASCENDING)], unique=True)
    db.employees.create_index([("email", ASCENDING)], unique=True, sparse=True)
    db.refresh_sessions.create_index([("expires_at", ASCENDING)], expireAfterSeconds=0)
    db.bookings.create_index([("reference", ASCENDING)], unique=True)
    db.bookings.create_index([("created_at", DESCENDING)])
    db.bookings.create_index([("trip_id", ASCENDING)], sparse=True)
    db.customers.create_index([("phone", ASCENDING)])
    db.invoices.create_index([("invoice_number", ASCENDING)], unique=True)
    db.trips.create_index([("reference", ASCENDING)], unique=True)
    db.trips.create_index([("driver_id", ASCENDING), ("scheduled_start", ASCENDING), ("scheduled_end", ASCENDING)])
    db.trips.create_index([("vehicle_id", ASCENDING), ("scheduled_start", ASCENDING), ("scheduled_end", ASCENDING)])
    db.trips.create_index([("status", ASCENDING), ("scheduled_start", ASCENDING)])
    db.gps_history.create_index([("trip_id", ASCENDING), ("timestamp", ASCENDING)])
    db.gps_history.create_index([("timestamp", ASCENDING)], expireAfterSeconds=int(os.getenv("GPS_RETENTION_DAYS", "180")) * 86400)
    db.tracking_sessions.create_index([("trip_id", ASCENDING), ("active", ASCENDING)])
    for name in ("vehicles", "drivers", "enquiries", "quotations", "payments", "tasks", "activity_logs", "audit_logs"):
        db[name].create_index([("created_at", DESCENDING)])
