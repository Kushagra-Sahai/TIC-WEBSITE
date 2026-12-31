import os
from threading import RLock

from pymongo import ASCENDING, DESCENDING, MongoClient
from pymongo.errors import ConfigurationError
from pymongo.database import Database
from .config import settings


class MongoConfigurationError(RuntimeError):
    """Raised when MongoDB settings are missing or malformed."""


_client: MongoClient | None = None
_client_lock = RLock()


def _get_client() -> MongoClient:
    """Create a Mongo client on first database use, not while importing the app.

    Vercel serves the independent Duty Slip Flask app from the same function.
    A bad or unavailable Mongo setting must not prevent that app from loading.
    Try both supported environment names because older deployments use
    MONGODB_URI while the current configuration uses MONGO_URL.
    """
    global _client
    if _client is not None:
        return _client

    with _client_lock:
        if _client is not None:
            return _client

        configured_urls = [
            os.getenv(name, "").strip()
            for name in ("MONGO_URL", "MONGODB_URI")
            if os.getenv(name, "").strip()
        ]
        if not configured_urls:
            configured_urls = [settings.mongo_url]

        last_error: ConfigurationError | None = None
        for mongo_url in dict.fromkeys(configured_urls):
            try:
                _client = MongoClient(mongo_url, serverSelectionTimeoutMS=5000, tz_aware=True)
                return _client
            except (ConfigurationError, ValueError) as exc:
                last_error = exc

        raise MongoConfigurationError(
            "MongoDB URL is invalid. Set a valid MONGO_URL or MONGODB_URI."
        ) from last_error


class _LazyMongoClient:
    def __getattr__(self, name: str):
        return getattr(_get_client(), name)

    def close(self) -> None:
        if _client is not None:
            _client.close()


class _LazyDatabase:
    def __getattr__(self, name: str):
        return getattr(_get_client()[settings.mongo_database], name)

    def __getitem__(self, name: str):
        return _get_client()[settings.mongo_database][name]


client = _LazyMongoClient()
db: Database = _LazyDatabase()  # type: ignore[assignment]


def ping_database() -> None:
    client.admin.command("ping")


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
