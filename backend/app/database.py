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
    db.customers.create_index([("phone", ASCENDING)])
    db.invoices.create_index([("invoice_number", ASCENDING)], unique=True)
    for name in ("vehicles", "drivers", "trips", "enquiries", "quotations", "payments", "tasks", "activity_logs", "audit_logs"):
        db[name].create_index([("created_at", DESCENDING)])
