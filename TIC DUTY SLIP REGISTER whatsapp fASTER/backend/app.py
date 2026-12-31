from __future__ import annotations

import base64
import hashlib
import hmac
import json
import math
import os
import posixpath
import re
import shutil
import tempfile
import uuid
import zipfile
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from functools import wraps
from io import BytesIO
from pathlib import Path
from secrets import compare_digest, token_bytes, token_urlsafe
from threading import RLock, Timer
from typing import Any
from urllib.parse import quote, urlencode, urljoin
from xml.etree import ElementTree
from xml.sax.saxutils import escape as xml_escape

import requests
from flask import Flask, jsonify, redirect, request, send_file, send_from_directory, session
from PIL import Image, ImageOps, UnidentifiedImageError
from werkzeug.exceptions import HTTPException
from werkzeug.middleware.proxy_fix import ProxyFix
from werkzeug.security import check_password_hash, generate_password_hash
from werkzeug.utils import secure_filename

try:
    from .database import DatabaseConfigurationError, DatabaseStorageError, MySQLStorage
except ImportError:  # Allows `python backend/app.py` during local development.
    from database import DatabaseConfigurationError, DatabaseStorageError, MySQLStorage


BASE_DIR = Path(__file__).resolve().parent
ENV_CANDIDATES = (
    BASE_DIR.parents[1] / ".env",  # Unified website workspace
    BASE_DIR.parent / ".env",  # Standalone Duty Slip deployment
    BASE_DIR / ".env",  # Legacy compatibility during migration
)
ENV_FILE = next((path for path in ENV_CANDIDATES if path.is_file()), ENV_CANDIDATES[0])


def load_env_file(env_file: Path) -> None:
    if not env_file.exists():
        return

    for raw_line in env_file.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("export "):
            line = line[7:].strip()

        key, separator, value = line.partition("=")
        key = key.strip()
        if not separator or not key or key in os.environ:
            continue

        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in {'"', "'"}:
            value = value[1:-1]
        os.environ[key] = value

    # The shared workspace env file uses service-prefixed names to keep
    # similarly named secrets for the two APIs separate. Map those values to
    # the legacy Flask setting names only when a direct process setting is not
    # already present.
    aliases = {
        "SECRET_KEY": "DUTY_SLIP_SECRET_KEY",
        "ADMIN_USERNAME": "DUTY_SLIP_ADMIN_USERNAME",
        "ADMIN_PASSWORD_HASH": "DUTY_SLIP_ADMIN_PASSWORD_HASH",
        "EMPLOYEE_PASSWORD_ENCRYPTION_KEY": "DUTY_SLIP_EMPLOYEE_PASSWORD_ENCRYPTION_KEY",
        "SESSION_COOKIE_SECURE": "DUTY_SLIP_SESSION_COOKIE_SECURE",
        "SESSION_LIFETIME_DAYS": "DUTY_SLIP_SESSION_LIFETIME_DAYS",
        "LOGIN_MAX_ATTEMPTS": "DUTY_SLIP_LOGIN_MAX_ATTEMPTS",
        "LOGIN_ATTEMPT_WINDOW_SECONDS": "DUTY_SLIP_LOGIN_ATTEMPT_WINDOW_SECONDS",
        "LOGIN_LOCKOUT_SECONDS": "DUTY_SLIP_LOGIN_LOCKOUT_SECONDS",
        "TIC_DATA_DIR": "DUTY_SLIP_DATA_DIR",
        "TIC_UPLOADS_DIR": "DUTY_SLIP_UPLOADS_DIR",
        "PUBLIC_BASE_URL": "DUTY_SLIP_PUBLIC_BASE_URL",
        "GOOGLE_DRIVE_BACKUP_ENABLED": "DUTY_SLIP_GOOGLE_DRIVE_BACKUP_ENABLED",
        "GOOGLE_DRIVE_FOLDER_ID": "DUTY_SLIP_GOOGLE_DRIVE_FOLDER_ID",
        "GOOGLE_DRIVE_CLIENT_ID": "DUTY_SLIP_GOOGLE_DRIVE_CLIENT_ID",
        "GOOGLE_DRIVE_CLIENT_SECRET": "DUTY_SLIP_GOOGLE_DRIVE_CLIENT_SECRET",
        "GOOGLE_DRIVE_REFRESH_TOKEN": "DUTY_SLIP_GOOGLE_DRIVE_REFRESH_TOKEN",
        "GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON": "DUTY_SLIP_GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON",
        "GOOGLE_DRIVE_SERVICE_ACCOUNT_FILE": "DUTY_SLIP_GOOGLE_DRIVE_SERVICE_ACCOUNT_FILE",
        "GOOGLE_DRIVE_BACKUP_DELAY_SECONDS": "DUTY_SLIP_GOOGLE_DRIVE_BACKUP_DELAY_SECONDS",
    }
    for setting, shared_name in aliases.items():
        if setting not in os.environ and os.environ.get(shared_name):
            os.environ[setting] = os.environ[shared_name]


load_env_file(ENV_FILE)


def resolve_storage_path(env_name: str, default: Path) -> Path:
    raw = str(os.environ.get(env_name) or "").strip()
    if not raw:
        return default.resolve()

    candidate = Path(raw)
    if not candidate.is_absolute():
        candidate = (default.parent / candidate).resolve()
    return candidate


DATA_DIR = resolve_storage_path("TIC_DATA_DIR", BASE_DIR / "data")
UPLOADS_DIR = resolve_storage_path("TIC_UPLOADS_DIR", BASE_DIR / "uploads")
IMAGE_UPLOADS_DIR = UPLOADS_DIR / "image"
PUBLIC_DIR = BASE_DIR.parent / "frontend"
CARS_FILE = DATA_DIR / "cars.json"
PROVIDERS_FILE = DATA_DIR / "providers.json"
DRIVERS_FILE = DATA_DIR / "drivers.json"
PROVIDER_WORKBOOK_DIR = DATA_DIR / "provider_records"
EMPLOYEES_FILE = DATA_DIR / "employees.json"
SLIPS_FILE = DATA_DIR / "slips.json"
SUBMISSIONS_FILE = DATA_DIR / "submissions.json"
AUDIT_LOG_FILE = DATA_DIR / "audit_logs.json"
AUDIT_LOG_MAX_ENTRIES = 2000
SLIP_COUNTER_FILE = DATA_DIR / "slip_counter.json"
EXCEL_EXPORT_FILE = DATA_DIR / "travel_info_center_records.xlsx"
FLEET_EXCEL_FILE = DATA_DIR / "fleet_records.xlsx"
EMPLOYEES_EXCEL_FILE = DATA_DIR / "employee_records.xlsx"
SECRETS_FILE = DATA_DIR / "runtime_secrets.json"
GOOGLE_DRIVE_BACKUP_FILE_NAME = "tic-duty-slip-backup-latest.zip"
GOOGLE_DRIVE_EXCEL_FILE_NAME = "travel_info_center_records.xlsx"
GOOGLE_DRIVE_FLEET_EXCEL_FILE_NAME = "fleet_records.xlsx"
GOOGLE_DRIVE_EMPLOYEES_EXCEL_FILE_NAME = "employee_records.xlsx"
GOOGLE_DRIVE_RECORDS_FOLDER_NAME = "monthly-excel-records"
GOOGLE_DRIVE_IMAGES_FOLDER_NAME = "driver-uploaded-images"
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
# Dashboard photos are evidence, so quality stays high enough to read a meter.
# 85 keeps the same file size as the previous quality-92-plus-optimize setting
# while costing noticeably less CPU per upload.
JPEG_SAVE_QUALITY = 85
DEFAULT_EMPLOYEE_ACCOUNTS: list[dict[str, str]] = []
DATA_LOCK = RLock()
DATA_LOCK_FILE = DATA_DIR / ".storage.lock"
DATA_LOCK_DEPTH = 0
MYSQL_STORAGE: MySQLStorage | None = None
SHARED_MONGO_CLIENT = None


def shared_mongo_enabled() -> bool:
    configured_backend = clean_text(os.environ.get("TIC_STORAGE_BACKEND")).lower()
    return configured_backend == "mongo" or (
        configured_backend != "mysql"
        and os.environ.get("VERCEL") == "1"
        and bool(os.environ.get("MONGO_URL") or os.environ.get("MONGODB_URI"))
    )


def shared_mongo_collection(file_path: Path):
    """Use Atlas for fleet records that must be shared across Vercel workers."""
    global SHARED_MONGO_CLIENT
    names = {
        PROVIDERS_FILE: "providers", CARS_FILE: "cars", DRIVERS_FILE: "drivers",
        EMPLOYEES_FILE: "employees", SLIPS_FILE: "slips", SUBMISSIONS_FILE: "submissions",
    }
    name = names.get(file_path)
    if not name:
        return None
    if SHARED_MONGO_CLIENT is None:
        from pymongo import MongoClient
        uri = clean_text(os.environ.get("MONGO_URL") or os.environ.get("MONGODB_URI"))
        if not uri:
            raise StorageError("MongoDB Atlas is not configured for shared fleet storage.")
        SHARED_MONGO_CLIENT = MongoClient(uri, serverSelectionTimeoutMS=5000)
    database_name = clean_text(os.environ.get("MONGO_DATABASE")) or "tic"
    return SHARED_MONGO_CLIENT[database_name][f"duty_slip_{name}"]


def shared_mongo_upload_bucket():
    from gridfs import GridFSBucket
    shared_mongo_collection(PROVIDERS_FILE)  # Initialize the shared client lazily.
    database_name = clean_text(os.environ.get("MONGO_DATABASE")) or "tic"
    return GridFSBucket(SHARED_MONGO_CLIENT[database_name], bucket_name="duty_slip_uploads")


def mongo_record_key(file_path: Path, record: dict[str, Any]) -> str:
    keys = {
        PROVIDERS_FILE: ("id", "providerId"), CARS_FILE: ("car_number", "carNumber"),
        DRIVERS_FILE: ("id", "driverId"), EMPLOYEES_FILE: ("id", "username"),
        SLIPS_FILE: ("slipNo", "slip_no"), SUBMISSIONS_FILE: ("slipNo", "slip_no"),
    }[file_path]
    return clean_text(next((record.get(name) for name in keys if record.get(name)), ""))
BACKUP_LOCK = RLock()
BACKUP_TIMER: Timer | None = None
BACKUP_RUNNING = False
EXCEL_SYNC_LOCK = RLock()
EXCEL_SYNC_TIMER: Timer | None = None
EXCEL_SYNC_PENDING = False
LAST_BACKUP_STATUS: dict[str, Any] = {
    "enabled": False,
    "ok": False,
    "message": "Google Drive backup is not configured.",
    "lastAttemptAt": "",
    "lastSuccessAt": "",
    "lastRestoreAt": "",
    "fileName": "",
    "fileId": "",
}
EMPLOYEE_PASSWORD_ENCRYPTION_PREFIX = "enc-v1:"
MONTH_FOLDER_NAMES = (
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
)
MONTHLY_EXCEL_FILE_PREFIX = "travel_info_center_records"
MONTHLY_FLEET_EXCEL_FILE_PREFIX = "fleet_records"
MONTHLY_EMPLOYEES_EXCEL_FILE_PREFIX = "employee_records"
CAR_EXPORT_COLUMNS = [
    ("car_number", "Car Number"),
    ("driver_name", "Driver Name"),
    ("phone", "Driver Phone Number"),
]
EMPLOYEE_EXPORT_COLUMNS = [
    ("username", "Username"),
    ("displayName", "Display Name"),
    ("createdAt", "Created At"),
    ("updatedAt", "Updated At"),
]
SLIP_EXPORT_COLUMNS = [
    ("slipNo", "Duty Slip Number"),
    ("carNumber", "Car Number"),
    ("driverName", "Driver Name"),
    ("driverPhoneNumber", "Driver Phone Number"),
    ("guestName", "Guest Name"),
    ("guestMobile", "Guest Mobile"),
    ("dutyDate", "Duty Start Date"),
    ("startTime", "Start Time"),
    ("reportingPlace", "Reporting Place"),
    ("createdAt", "Created At"),
]
SUBMISSION_EXPORT_COLUMNS = [
    ("slipNo", "Duty Slip Number"),
    ("submissionStatus", "Driver Submission Status"),
    ("carNumber", "Car Number"),
    ("driverName", "Driver Name"),
    ("driverPhoneNumber", "Driver Phone Number"),
    ("guestName", "Guest Name"),
    ("guestMobile", "Guest Mobile"),
    ("dutyDate", "Duty Start Date"),
    ("startTime", "Start Time"),
    ("reportingPlace", "Reporting Place"),
    ("startMeter", "Start Meter"),
    ("openingSavedAt", "Opening Saved At"),
    ("openingLatitude", "Opening Latitude"),
    ("openingLongitude", "Opening Longitude"),
    ("openingAddress", "Opening Address"),
    ("openingCity", "Opening City"),
    ("openingImage", "Opening Image Link"),
    ("closeDate", "Duty Close Date"),
    ("closeTime", "Close Time"),
    ("closeMeter", "Close Meter"),
    ("submittedAt", "Submitted At"),
    ("closingLatitude", "Closing Latitude"),
    ("closingLongitude", "Closing Longitude"),
    ("closingAddress", "Closing Address"),
    ("closingCity", "Closing City"),
    ("closingImage", "Closing Image Link"),
    ("timestamp", "Driver Timestamp"),
]
COMBINED_EXPORT_COLUMNS = [
    ("slipNo", "Duty Slip Number"),
    ("status", "Status"),
    ("carNumber", "Car Number"),
    ("providerName", "Car Provider"),
    ("driverName", "Driver Name"),
    ("driverPhoneNumber", "Driver Phone Number"),
    ("guestName", "Guest Name"),
    ("guestMobile", "Guest Mobile"),
    ("dutyDate", "Duty Start Date"),
    ("startTime", "Start Time"),
    ("reportingPlace", "Reporting Place"),
    ("createdAt", "Owner Entry Created At"),
    ("startMeter", "Driver Start Meter"),
    ("openingSavedAt", "Opening Saved At"),
    ("openingLatitude", "Opening Latitude"),
    ("openingLongitude", "Opening Longitude"),
    ("openingAddress", "Opening Address"),
    ("openingCity", "Opening City"),
    ("closeDate", "Driver Close Date"),
    ("closeTime", "Driver Close Time"),
    ("closeMeter", "Driver Close Meter"),
    ("timestamp", "Driver Timestamp"),
    ("submittedAt", "Driver Submitted At"),
    ("closingLatitude", "Closing Latitude"),
    ("closingLongitude", "Closing Longitude"),
    ("closingAddress", "Closing Address"),
    ("closingCity", "Closing City"),
    ("openingImage", "Opening Image Link"),
    ("closingImage", "Closing Image Link"),
]


class StorageError(RuntimeError):
    pass


def mysql_storage_enabled() -> bool:
    return clean_text(os.environ.get("TIC_STORAGE_BACKEND") or "json").lower() == "mysql"


def initialize_database_storage() -> None:
    """Set up production persistence before any request can use application data."""
    global MYSQL_STORAGE
    if not mysql_storage_enabled():
        MYSQL_STORAGE = None
        return

    try:
        storage = MySQLStorage.from_environment()
        storage.initialize_schema()
        storage.migrate_legacy_json(DATA_DIR)
        MYSQL_STORAGE = storage
    except (DatabaseConfigurationError, DatabaseStorageError) as exc:
        raise StorageError(f"MySQL production storage is unavailable: {exc}") from exc


def mysql_collection_for_path(file_path: Path) -> str | None:
    return MySQLStorage._collection_name_from_path(file_path) if MYSQL_STORAGE else None


def acquire_process_lock(handle) -> None:
    """Block until this process owns the shared storage lock."""
    try:
        import fcntl
    except ImportError:  # Windows development machines.
        import msvcrt

        handle.seek(0)
        msvcrt.locking(handle.fileno(), msvcrt.LK_LOCK, 1)
    else:
        fcntl.flock(handle.fileno(), fcntl.LOCK_EX)


def release_process_lock(handle) -> None:
    try:
        import fcntl
    except ImportError:
        import msvcrt

        handle.seek(0)
        msvcrt.locking(handle.fileno(), msvcrt.LK_UNLCK, 1)
    else:
        fcntl.flock(handle.fileno(), fcntl.LOCK_UN)


@contextmanager
def data_lock():
    """Serialize storage access across threads *and* across worker processes.

    The in-process RLock alone is not enough. Passenger and multi-worker
    gunicorn each run several processes, and every process gets its own RLock,
    so two staff saving at the same moment could overwrite each other's JSON.
    An OS lock on a shared file makes the exclusion machine-wide.

    Reentrant: DATA_LOCK is held for the whole block, so only the owning thread
    can touch the depth counter, and nested calls skip re-locking the file.
    """
    global DATA_LOCK_DEPTH
    with DATA_LOCK:
        handle = None
        if DATA_LOCK_DEPTH == 0:
            try:
                DATA_DIR.mkdir(parents=True, exist_ok=True)
                handle = DATA_LOCK_FILE.open("a+b")
                acquire_process_lock(handle)
            except OSError:
                # Never take the app down over the lock file. The in-process
                # lock still covers the common single-process deployment.
                if handle is not None:
                    handle.close()
                    handle = None
        DATA_LOCK_DEPTH += 1
        try:
            yield
        finally:
            DATA_LOCK_DEPTH -= 1
            if handle is not None:
                try:
                    release_process_lock(handle)
                finally:
                    handle.close()


def ensure_storage() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    IMAGE_UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    if mysql_storage_enabled():
        return
    for file_path in (CARS_FILE, SLIPS_FILE, SUBMISSIONS_FILE, PROVIDERS_FILE, DRIVERS_FILE):
        if not file_path.exists():
            file_path.write_text("[]", encoding="utf-8")
    if not EMPLOYEES_FILE.exists():
        EMPLOYEES_FILE.write_text(json.dumps(DEFAULT_EMPLOYEE_ACCOUNTS, indent=2), encoding="utf-8")


def read_json(file_path: Path) -> list[dict[str, Any]]:
    ensure_storage()
    if shared_mongo_enabled() and file_path in {PROVIDERS_FILE, CARS_FILE, DRIVERS_FILE, EMPLOYEES_FILE, SLIPS_FILE, SUBMISSIONS_FILE}:
        collection = shared_mongo_collection(file_path)
        records = [item["record"] for item in collection.find({}, {"record": 1}) if isinstance(item.get("record"), dict)]
        if records:
            return records
        with data_lock():
            raw = file_path.read_text(encoding="utf-8").strip()
        legacy = json.loads(raw) if raw else []
        if legacy:
            write_json(file_path, legacy, sync_excel=False)
            return legacy
        return []
    collection = mysql_collection_for_path(file_path)
    if collection:
        try:
            return MYSQL_STORAGE.read_collection(collection)  # type: ignore[union-attr]
        except DatabaseStorageError as exc:
            raise StorageError(f"Unable to read {collection} from MySQL.") from exc
    with data_lock():
        try:
            raw = file_path.read_text(encoding="utf-8").strip()
        except OSError as exc:
            raise StorageError(f"Unable to read {file_path.name}.") from exc

    try:
        payload = json.loads(raw) if raw else []
    except json.JSONDecodeError as exc:
        raise StorageError(f"{file_path.name} contains invalid JSON.") from exc

    if not isinstance(payload, list):
        raise StorageError(f"{file_path.name} must contain a JSON array.")
    if not all(isinstance(item, dict) for item in payload):
        raise StorageError(f"{file_path.name} must contain only JSON objects.")
    return payload


def write_json(
    file_path: Path,
    payload: list[dict[str, Any]],
    *,
    sync_excel: bool = True,
) -> None:
    ensure_storage()
    if shared_mongo_enabled() and file_path in {PROVIDERS_FILE, CARS_FILE, DRIVERS_FILE, EMPLOYEES_FILE, SLIPS_FILE, SUBMISSIONS_FILE}:
        collection = shared_mongo_collection(file_path)
        keys = []
        for record in payload:
            key = mongo_record_key(file_path, record)
            if key:
                keys.append(key)
                collection.replace_one({"_id": key}, {"_id": key, "record": record}, upsert=True)
        collection.delete_many({"_id": {"$nin": keys}})
        if sync_excel:
            schedule_excel_sync()
        schedule_google_drive_backup(f"{file_path.stem} updated")
        return
    collection = mysql_collection_for_path(file_path)
    if collection:
        try:
            MYSQL_STORAGE.upsert_collection(collection, payload)  # type: ignore[union-attr]
        except DatabaseStorageError as exc:
            raise StorageError(f"Unable to save {collection} to MySQL.") from exc
        if sync_excel:
            schedule_excel_sync()
        schedule_google_drive_backup(f"{collection} updated")
        return
    with data_lock():
        temp_handle = None
        temp_path: Path | None = None
        try:
            temp_handle = tempfile.NamedTemporaryFile(
                "w",
                encoding="utf-8",
                dir=file_path.parent,
                prefix=f".{file_path.name}.",
                suffix=".tmp",
                delete=False,
            )
            temp_path = Path(temp_handle.name)
            # Serialize once, then verify the file byte-for-byte against what we
            # meant to write. Re-parsing the file and deep-comparing the objects
            # costs far more and proves less.
            serialized = json.dumps(payload, indent=2) + "\n"
            temp_handle.write(serialized)
            temp_handle.flush()
            os.fsync(temp_handle.fileno())
            temp_handle.close()
            temp_path.replace(file_path)
            if file_path.read_text(encoding="utf-8") != serialized:
                raise StorageError(f"Unable to verify saved {file_path.name}.")
        except OSError as exc:
            raise StorageError(f"Unable to write {file_path.name}.") from exc
        except (TypeError, ValueError) as exc:
            raise StorageError(f"Unable to write {file_path.name}.") from exc
        finally:
            if temp_handle and not temp_handle.closed:
                temp_handle.close()
            if temp_path and temp_path.exists():
                temp_path.unlink(missing_ok=True)
    if sync_excel:
        schedule_excel_sync()
    schedule_google_drive_backup(f"{file_path.name} updated")


def slip_is_archived(slip: dict[str, Any]) -> bool:
    """Archived slips stay in storage so they can be restored, but stay hidden."""
    return bool(slip.get("archived")) or bool(clean_text(slip.get("archivedAt")))


def read_active_slips() -> list[dict[str, Any]]:
    """Slips for display and export: everything except archived ones.

    Archived slips remain in slips.json on purpose. That keeps duty slip
    numbering monotonic and lets an owner restore a slip later.
    """
    return [slip for slip in read_json(SLIPS_FILE) if not slip_is_archived(slip)]


def read_json_object(file_path: Path) -> dict[str, Any]:
    ensure_storage()
    with data_lock():
        try:
            raw = file_path.read_text(encoding="utf-8").strip()
        except OSError as exc:
            raise StorageError(f"Unable to read {file_path.name}.") from exc

    try:
        payload = json.loads(raw) if raw else {}
    except json.JSONDecodeError as exc:
        raise StorageError(f"{file_path.name} contains invalid JSON.") from exc

    if not isinstance(payload, dict):
        raise StorageError(f"{file_path.name} must contain a JSON object.")
    return payload


def write_json_object(file_path: Path, payload: dict[str, Any]) -> None:
    ensure_storage()
    with data_lock():
        temp_handle = None
        temp_path: Path | None = None
        try:
            temp_handle = tempfile.NamedTemporaryFile(
                "w",
                encoding="utf-8",
                dir=file_path.parent,
                prefix=f".{file_path.name}.",
                suffix=".tmp",
                delete=False,
            )
            temp_path = Path(temp_handle.name)
            # Serialize once, then verify the file byte-for-byte against what we
            # meant to write. Re-parsing the file and deep-comparing the objects
            # costs far more and proves less.
            serialized = json.dumps(payload, indent=2) + "\n"
            temp_handle.write(serialized)
            temp_handle.flush()
            os.fsync(temp_handle.fileno())
            temp_handle.close()
            temp_path.replace(file_path)
            if file_path.read_text(encoding="utf-8") != serialized:
                raise StorageError(f"Unable to verify saved {file_path.name}.")
        except OSError as exc:
            raise StorageError(f"Unable to write {file_path.name}.") from exc
        except (TypeError, ValueError) as exc:
            raise StorageError(f"Unable to write {file_path.name}.") from exc
        finally:
            if temp_handle and not temp_handle.closed:
                temp_handle.close()
            if temp_path and temp_path.exists():
                temp_path.unlink(missing_ok=True)
    schedule_google_drive_backup(f"{file_path.name} updated")


def clean_text(value: Any) -> str:
    return str(value or "").strip()


def utc_now() -> datetime:
    """Current UTC time as a naive datetime.

    Replaces utc_now(), which is deprecated from Python 3.12. It
    deliberately returns a *naive* value rather than an aware one, because that
    is what the rest of the app is built on:

    - timestamp_now() appends a literal "Z" to isoformat(); an aware value
      would render "+00:00Z" and corrupt every stored timestamp.
    - the login rate limiter subtracts stored datetimes from this value, and
      mixing naive with aware raises TypeError.

    Behaviour is therefore identical to the old call, just not deprecated.
    """
    return datetime.now(timezone.utc).replace(tzinfo=None)


def env_flag(name: str, default: bool = False) -> bool:
    raw = clean_text(os.environ.get(name))
    if not raw:
        return default
    return raw.casefold() in {"1", "true", "yes", "on"}


def env_int(name: str, default: int, *, minimum: int = 0) -> int:
    raw = clean_text(os.environ.get(name))
    if not raw:
        return default
    try:
        value = int(raw)
    except ValueError:
        return default
    return max(minimum, value)


def google_drive_backup_enabled() -> bool:
    return env_flag("GOOGLE_DRIVE_BACKUP_ENABLED") and bool(
        clean_text(os.environ.get("GOOGLE_DRIVE_FOLDER_ID"))
    )


def google_drive_oauth_configured() -> bool:
    return all(
        clean_text(os.environ.get(name))
        for name in (
            "GOOGLE_DRIVE_CLIENT_ID",
            "GOOGLE_DRIVE_CLIENT_SECRET",
            "GOOGLE_DRIVE_REFRESH_TOKEN",
        )
    )


def google_drive_service_account_configured() -> bool:
    return bool(
        clean_text(os.environ.get("GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON"))
        or clean_text(os.environ.get("GOOGLE_DRIVE_SERVICE_ACCOUNT_FILE"))
    )


def running_on_vercel() -> bool:
    return env_flag("VERCEL") or bool(clean_text(os.environ.get("VERCEL_ENV")))


def update_backup_status(**updates: Any) -> None:
    with BACKUP_LOCK:
        LAST_BACKUP_STATUS.update(updates)


def google_drive_service_account_payload() -> dict[str, Any]:
    raw_json = clean_text(os.environ.get("GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON"))
    credentials_file = clean_text(os.environ.get("GOOGLE_DRIVE_SERVICE_ACCOUNT_FILE"))

    if raw_json:
        try:
            return json.loads(raw_json)
        except json.JSONDecodeError as exc:
            raise RuntimeError("GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON contains invalid JSON.") from exc

    if credentials_file:
        path = Path(credentials_file)
        if not path.is_absolute():
            path = (BASE_DIR / path).resolve()
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except OSError as exc:
            raise RuntimeError("Unable to read GOOGLE_DRIVE_SERVICE_ACCOUNT_FILE.") from exc
        except json.JSONDecodeError as exc:
            raise RuntimeError("Google Drive service account file contains invalid JSON.") from exc

    raise RuntimeError(
        "Google Drive backup needs GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON or GOOGLE_DRIVE_SERVICE_ACCOUNT_FILE."
    )


def build_google_drive_credentials():
    if google_drive_oauth_configured():
        from google.oauth2.credentials import Credentials

        return Credentials(
            None,
            refresh_token=clean_text(os.environ.get("GOOGLE_DRIVE_REFRESH_TOKEN")),
            token_uri="https://oauth2.googleapis.com/token",
            client_id=clean_text(os.environ.get("GOOGLE_DRIVE_CLIENT_ID")),
            client_secret=clean_text(os.environ.get("GOOGLE_DRIVE_CLIENT_SECRET")),
            scopes=["https://www.googleapis.com/auth/drive.file"],
        )

    if google_drive_service_account_configured():
        from google.oauth2 import service_account

        return service_account.Credentials.from_service_account_info(
            google_drive_service_account_payload(),
            scopes=["https://www.googleapis.com/auth/drive"],
        )

    raise RuntimeError(
        "Google Drive backup needs OAuth credentials or service account credentials."
    )


def build_google_drive_service():
    from googleapiclient.discovery import build

    credentials = build_google_drive_credentials()
    return build("drive", "v3", credentials=credentials, cache_discovery=False)


def drive_query_value(value: str) -> str:
    return value.replace("\\", "\\\\").replace("'", "\\'")


def find_google_drive_child(
    service,
    parent_id: str,
    name: str,
    *,
    mime_type: str = "",
) -> dict[str, Any] | None:
    query_parts = [
        f"'{drive_query_value(parent_id)}' in parents",
        "trashed = false",
        f"name = '{drive_query_value(name)}'",
    ]
    if mime_type:
        query_parts.append(f"mimeType = '{drive_query_value(mime_type)}'")

    response = (
        service.files()
        .list(
            q=" and ".join(query_parts),
            spaces="drive",
            fields="files(id,name,mimeType,modifiedTime)",
            orderBy="modifiedTime desc",
            pageSize=1,
            supportsAllDrives=True,
            includeItemsFromAllDrives=True,
        )
        .execute()
    )
    files = response.get("files") or []
    return files[0] if files else None


def ensure_google_drive_folder(service, parent_id: str, name: str) -> str:
    folder = find_google_drive_child(
        service,
        parent_id,
        name,
        mime_type="application/vnd.google-apps.folder",
    )
    if folder:
        return clean_text(folder.get("id"))

    created = (
        service.files()
        .create(
            body={
                "name": name,
                "parents": [parent_id],
                "mimeType": "application/vnd.google-apps.folder",
            },
            fields="id,name",
            supportsAllDrives=True,
        )
        .execute()
    )
    return clean_text(created.get("id"))


def upsert_google_drive_file(
    service,
    parent_id: str,
    name: str,
    media,
    *,
    mime_type: str = "",
    description: str = "",
) -> dict[str, Any]:
    existing = find_google_drive_child(service, parent_id, name, mime_type=mime_type)
    metadata = {"name": name}
    if description:
        metadata["description"] = description

    if existing:
        return (
            service.files()
            .update(
                fileId=existing["id"],
                body=metadata,
                media_body=media,
                fields="id,name,webViewLink,modifiedTime",
                supportsAllDrives=True,
            )
            .execute()
        )

    return (
        service.files()
        .create(
            body={**metadata, "parents": [parent_id]},
            media_body=media,
            fields="id,name,webViewLink,modifiedTime",
            supportsAllDrives=True,
        )
        .execute()
    )


def build_google_drive_backup_archive() -> tuple[BytesIO, str]:
    file_name = GOOGLE_DRIVE_BACKUP_FILE_NAME
    archive_buffer = BytesIO()

    with data_lock():
        flush_excel_sync()
        with zipfile.ZipFile(archive_buffer, "w", compression=zipfile.ZIP_DEFLATED) as archive:
            if MYSQL_STORAGE:
                try:
                    database_dump = MYSQL_STORAGE.export_logical_backup()
                except DatabaseStorageError as exc:
                    raise StorageError("Unable to create the MySQL backup payload.") from exc
                archive.writestr(
                    "database/tic-mysql-logical-backup.json",
                    json.dumps(database_dump, ensure_ascii=False, indent=2),
                )
            for root, label in ((DATA_DIR, "data"), (UPLOADS_DIR, "uploads")):
                if not root.exists():
                    continue
                for file_path in sorted(
                    path
                    for path in root.rglob("*")
                    if path.is_file() and path.name != DATA_LOCK_FILE.name
                ):
                    archive.write(file_path, arcname=f"{label}/{file_path.relative_to(root).as_posix()}")

    archive_buffer.seek(0)
    return archive_buffer, file_name


def storage_has_user_data() -> bool:
    ensure_storage()
    if MYSQL_STORAGE:
        try:
            return any(MYSQL_STORAGE.read_collection(name) for name in ("cars", "providers", "drivers", "employees", "slips", "submissions")) or any(
                path.is_file() for path in UPLOADS_DIR.rglob("*")
            )
        except DatabaseStorageError:
            return True
    for file_path in (CARS_FILE, PROVIDERS_FILE, DRIVERS_FILE, SLIPS_FILE, SUBMISSIONS_FILE, EMPLOYEES_FILE):
        try:
            payload = json.loads(file_path.read_text(encoding="utf-8") or "[]")
        except (OSError, json.JSONDecodeError):
            return True
        if isinstance(payload, list) and payload:
            return True

    return any(path.is_file() for path in UPLOADS_DIR.rglob("*"))


def json_cache_has_records(file_path: Path) -> bool:
    try:
        payload = json.loads(file_path.read_text(encoding="utf-8") or "[]")
    except (OSError, json.JSONDecodeError):
        return False
    return isinstance(payload, list) and bool(payload)


def fleet_cache_missing() -> bool:
    ensure_storage()
    if MYSQL_STORAGE:
        try:
            return not bool(MYSQL_STORAGE.read_collection("cars"))
        except DatabaseStorageError:
            return True
    return not json_cache_has_records(CARS_FILE)


def safe_extract_backup_archive(archive_buffer: BytesIO) -> None:
    archive_buffer.seek(0)
    with zipfile.ZipFile(archive_buffer) as archive:
        for member in archive.infolist():
            if member.is_dir():
                continue

            normalized_name = member.filename.replace("\\", "/")
            if normalized_name.startswith("/") or ".." in normalized_name.split("/"):
                continue

            if normalized_name.startswith("data/"):
                target_root = DATA_DIR
                relative_name = normalized_name.removeprefix("data/")
            elif normalized_name.startswith("uploads/"):
                target_root = UPLOADS_DIR
                relative_name = normalized_name.removeprefix("uploads/")
            else:
                continue

            if not relative_name:
                continue

            target = (target_root / relative_name).resolve()
            try:
                target.relative_to(target_root.resolve())
            except ValueError:
                continue

            target.parent.mkdir(parents=True, exist_ok=True)
            with archive.open(member) as source, target.open("wb") as destination:
                destination.write(source.read())


def restore_mysql_backup_from_archive(archive_buffer: BytesIO) -> bool:
    if not MYSQL_STORAGE:
        return False
    archive_buffer.seek(0)
    with zipfile.ZipFile(archive_buffer) as archive:
        try:
            raw_payload = archive.read("database/tic-mysql-logical-backup.json")
        except KeyError:
            return False
    try:
        payload = json.loads(raw_payload.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise StorageError("The MySQL backup payload is invalid.") from exc
    try:
        MYSQL_STORAGE.restore_logical_backup(payload)
    except DatabaseStorageError as exc:
        raise StorageError("Unable to restore the MySQL backup payload.") from exc
    return True


def find_latest_google_drive_backup(service) -> dict[str, Any] | None:
    folder_id = clean_text(os.environ.get("GOOGLE_DRIVE_FOLDER_ID"))
    query = (
        f"'{folder_id}' in parents and "
        "trashed = false and "
        "mimeType = 'application/zip' and "
        f"name = '{GOOGLE_DRIVE_BACKUP_FILE_NAME}'"
    )
    response = (
        service.files()
        .list(
            q=query,
            spaces="drive",
            fields="files(id,name,createdTime,modifiedTime)",
            orderBy="createdTime desc",
            pageSize=1,
            supportsAllDrives=True,
            includeItemsFromAllDrives=True,
        )
        .execute()
    )
    files = response.get("files") or []
    if files:
        return files[0]

    legacy_query = (
        f"'{folder_id}' in parents and "
        "trashed = false and "
        "mimeType = 'application/zip' and "
        "name contains 'tic-duty-slip-backup-'"
    )
    legacy_response = (
        service.files()
        .list(
            q=legacy_query,
            spaces="drive",
            fields="files(id,name,createdTime,modifiedTime)",
            orderBy="createdTime desc",
            pageSize=1,
            supportsAllDrives=True,
            includeItemsFromAllDrives=True,
        )
        .execute()
    )
    legacy_files = legacy_response.get("files") or []
    return legacy_files[0] if legacy_files else None


def mirror_uploaded_images_to_google_drive(service, parent_id: str) -> int:
    if not UPLOADS_DIR.exists():
        return 0

    from googleapiclient.http import MediaFileUpload

    images_folder_id = ensure_google_drive_folder(service, parent_id, GOOGLE_DRIVE_IMAGES_FOLDER_NAME)
    count = 0
    for file_path in sorted(path for path in UPLOADS_DIR.rglob("*") if path.is_file()):
        relative_name = file_path.relative_to(UPLOADS_DIR).as_posix().replace("/", " - ")
        media = MediaFileUpload(str(file_path), mimetype="image/jpeg", resumable=False)
        upsert_google_drive_file(
            service,
            images_folder_id,
            relative_name,
            media,
            mime_type="image/jpeg",
            description="Travel Info Center driver uploaded dashboard image.",
        )
        count += 1
    return count


def mirror_monthly_excels_to_google_drive(service, parent_id: str) -> int:
    monthly_files = sorted(
        [
            *discover_monthly_excel_files(),
            *discover_excel_files_by_prefix(MONTHLY_FLEET_EXCEL_FILE_PREFIX),
            *discover_excel_files_by_prefix(MONTHLY_EMPLOYEES_EXCEL_FILE_PREFIX),
        ]
    )
    if not monthly_files:
        return 0

    from googleapiclient.http import MediaFileUpload

    records_folder_id = ensure_google_drive_folder(
        service,
        parent_id,
        GOOGLE_DRIVE_RECORDS_FOLDER_NAME,
    )
    year_folder_ids: dict[str, str] = {}
    month_folder_ids: dict[tuple[str, str], str] = {}
    count = 0

    for file_path in monthly_files:
        match = re.search(r"(\d{4})-(\d{2})", file_path.name)
        if match:
            year = match.group(1)
            month_name = MONTH_FOLDER_NAMES[int(match.group(2)) - 1]
        else:
            year = clean_text(file_path.parent.parent.name) or str(utc_now().year)
            month_name = clean_text(file_path.parent.name) or MONTH_FOLDER_NAMES[utc_now().month - 1]

        year_folder_id = year_folder_ids.get(year)
        if not year_folder_id:
            year_folder_id = ensure_google_drive_folder(service, records_folder_id, year)
            year_folder_ids[year] = year_folder_id

        month_key = (year, month_name)
        month_folder_id = month_folder_ids.get(month_key)
        if not month_folder_id:
            month_folder_id = ensure_google_drive_folder(service, year_folder_id, month_name)
            month_folder_ids[month_key] = month_folder_id

        media = MediaFileUpload(
            str(file_path),
            mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            resumable=False,
        )
        upsert_google_drive_file(
            service,
            month_folder_id,
            file_path.name,
            media,
            mime_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            description="Travel Info Center monthly Excel records.",
        )
        count += 1

    return count


def restore_google_drive_backup(*, force: bool = False) -> dict[str, Any]:
    if not google_drive_backup_enabled():
        return {
            "enabled": False,
            "ok": False,
            "message": "Google Drive backup is not configured.",
            "lastAttemptAt": timestamp_now(),
        }

    ensure_storage()
    if not force and storage_has_user_data():
        status = {
            "enabled": True,
            "ok": True,
            "message": "Local storage already has data; restore skipped.",
            "lastAttemptAt": timestamp_now(),
        }
        update_backup_status(**status)
        return dict(LAST_BACKUP_STATUS)

    try:
        from googleapiclient.http import MediaIoBaseDownload
    except ImportError as exc:
        raise RuntimeError(
            "Google Drive backup dependencies are missing. Install google-api-python-client and google-auth."
        ) from exc

    update_backup_status(
        enabled=True,
        ok=False,
        message="Restoring latest backup from Google Drive...",
        lastAttemptAt=timestamp_now(),
    )

    service = build_google_drive_service()
    latest_backup = find_latest_google_drive_backup(service)
    if not latest_backup:
        status = {
            "enabled": True,
            "ok": False,
            "message": "No Google Drive backup file found yet.",
            "lastAttemptAt": timestamp_now(),
        }
        update_backup_status(**status)
        return dict(LAST_BACKUP_STATUS)

    archive_buffer = BytesIO()
    request_handle = service.files().get_media(
        fileId=latest_backup["id"],
        supportsAllDrives=True,
    )
    downloader = MediaIoBaseDownload(archive_buffer, request_handle)
    done = False
    while not done:
        _progress, done = downloader.next_chunk()

    with data_lock():
        safe_extract_backup_archive(archive_buffer)
        restore_mysql_backup_from_archive(archive_buffer)
        sync_excel_workbook()

    status = {
        "enabled": True,
        "ok": True,
        "message": "Backup restored from Google Drive.",
        "lastRestoreAt": timestamp_now(),
        "fileName": latest_backup.get("name") or "",
        "fileId": latest_backup.get("id") or "",
    }
    update_backup_status(**status)
    return dict(LAST_BACKUP_STATUS)


def restore_google_drive_backup_if_needed(logger) -> None:
    if not google_drive_backup_enabled():
        return
    should_restore = not storage_has_user_data() or (running_on_vercel() and fleet_cache_missing())
    if not should_restore:
        return

    try:
        restore_google_drive_backup(force=running_on_vercel() and fleet_cache_missing())
    except Exception as exc:
        logger.warning("Google Drive restore skipped: %s", exc)
        update_backup_status(
            enabled=True,
            ok=False,
            message=f"Google Drive restore failed: {exc}",
            lastAttemptAt=timestamp_now(),
        )


def restore_fleet_cache_if_missing(logger=None) -> None:
    if MYSQL_STORAGE:
        return
    if not google_drive_backup_enabled() or not fleet_cache_missing():
        return
    try:
        restore_google_drive_backup(force=True)
        restore_json_cache_from_monthly_excels()
    except Exception as exc:
        if logger:
            logger.warning("Fleet restore skipped: %s", exc)
        update_backup_status(
            enabled=True,
            ok=False,
            message=f"Fleet restore failed: {exc}",
            lastAttemptAt=timestamp_now(),
        )


def upload_google_drive_backup() -> dict[str, Any]:
    if not google_drive_backup_enabled():
        status = {
            "enabled": False,
            "ok": False,
            "message": "Google Drive backup is not configured.",
            "lastAttemptAt": timestamp_now(),
        }
        update_backup_status(**status)
        return dict(LAST_BACKUP_STATUS)

    update_backup_status(
        enabled=True,
        ok=False,
        message="Uploading backup to Google Drive...",
        lastAttemptAt=timestamp_now(),
    )

    try:
        from googleapiclient.http import MediaFileUpload, MediaIoBaseUpload
    except ImportError as exc:
        raise RuntimeError(
            "Google Drive backup dependencies are missing. Install google-api-python-client and google-auth."
        ) from exc

    folder_id = clean_text(os.environ.get("GOOGLE_DRIVE_FOLDER_ID"))
    archive_buffer, file_name = build_google_drive_backup_archive()
    service = build_google_drive_service()
    backup_media = MediaIoBaseUpload(archive_buffer, mimetype="application/zip", resumable=False)
    uploaded_backup = upsert_google_drive_file(
        service,
        folder_id,
        file_name,
        backup_media,
        mime_type="application/zip",
        description="Latest complete Travel Info Center duty slip backup.",
    )

    with data_lock():
        flush_excel_sync()
    excel_media = MediaFileUpload(
        str(EXCEL_EXPORT_FILE),
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        resumable=False,
    )
    uploaded_excel = upsert_google_drive_file(
        service,
        folder_id,
        GOOGLE_DRIVE_EXCEL_FILE_NAME,
        excel_media,
        mime_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        description="Latest Travel Info Center Excel records.",
    )
    fleet_excel_media = MediaFileUpload(
        str(FLEET_EXCEL_FILE),
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        resumable=False,
    )
    uploaded_fleet_excel = upsert_google_drive_file(
        service,
        folder_id,
        GOOGLE_DRIVE_FLEET_EXCEL_FILE_NAME,
        fleet_excel_media,
        mime_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        description="Latest Travel Info Center fleet Excel records.",
    )
    employees_excel_media = MediaFileUpload(
        str(EMPLOYEES_EXCEL_FILE),
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        resumable=False,
    )
    uploaded_employees_excel = upsert_google_drive_file(
        service,
        folder_id,
        GOOGLE_DRIVE_EMPLOYEES_EXCEL_FILE_NAME,
        employees_excel_media,
        mime_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        description="Latest Travel Info Center employee Excel records.",
    )
    monthly_excel_count = mirror_monthly_excels_to_google_drive(service, folder_id)
    image_count = mirror_uploaded_images_to_google_drive(service, folder_id)

    status = {
        "enabled": True,
        "ok": True,
        "message": (
            "Google Drive updated: latest backup, master Excel files, "
            f"{monthly_excel_count} monthly Excel file(s), and {image_count} image file(s)."
        ),
        "lastSuccessAt": timestamp_now(),
        "fileName": uploaded_backup.get("name") or file_name,
        "fileId": uploaded_backup.get("id") or "",
        "excelFileName": uploaded_excel.get("name") or GOOGLE_DRIVE_EXCEL_FILE_NAME,
        "excelFileId": uploaded_excel.get("id") or "",
        "fleetExcelFileName": uploaded_fleet_excel.get("name") or GOOGLE_DRIVE_FLEET_EXCEL_FILE_NAME,
        "fleetExcelFileId": uploaded_fleet_excel.get("id") or "",
        "employeesExcelFileName": uploaded_employees_excel.get("name") or GOOGLE_DRIVE_EMPLOYEES_EXCEL_FILE_NAME,
        "employeesExcelFileId": uploaded_employees_excel.get("id") or "",
        "monthlyExcelCount": monthly_excel_count,
        "imageCount": image_count,
    }
    update_backup_status(**status)
    return dict(LAST_BACKUP_STATUS)


def run_google_drive_backup() -> None:
    global BACKUP_RUNNING

    with BACKUP_LOCK:
        if BACKUP_RUNNING:
            return
        BACKUP_RUNNING = True

    try:
        upload_google_drive_backup()
    except Exception as exc:
        update_backup_status(
            enabled=google_drive_backup_enabled(),
            ok=False,
            message=str(exc),
            lastAttemptAt=timestamp_now(),
        )
    finally:
        with BACKUP_LOCK:
            BACKUP_RUNNING = False


def schedule_google_drive_backup(reason: str = "data changed") -> None:
    global BACKUP_TIMER

    if not google_drive_backup_enabled():
        update_backup_status(
            enabled=False,
            ok=False,
            message="Google Drive backup is not configured.",
        )
        return

    if running_on_vercel():
        update_backup_status(
            enabled=True,
            ok=False,
            message=f"Backing up now: {reason}.",
            lastAttemptAt=timestamp_now(),
        )
        run_google_drive_backup()
        return

    delay = env_int("GOOGLE_DRIVE_BACKUP_DELAY_SECONDS", 20, minimum=1)
    with BACKUP_LOCK:
        if BACKUP_TIMER is not None:
            BACKUP_TIMER.cancel()
        update_backup_status(
            enabled=True,
            ok=False,
            message=f"Backup scheduled: {reason}.",
            lastAttemptAt=timestamp_now(),
        )
        BACKUP_TIMER = Timer(delay, run_google_drive_backup)
        BACKUP_TIMER.daemon = True
        BACKUP_TIMER.start()


def employee_password_encryption_secret() -> str:
    return clean_text(os.environ.get("EMPLOYEE_PASSWORD_ENCRYPTION_KEY") or os.environ.get("SECRET_KEY"))


def employee_password_keystream(key: bytes, nonce: bytes, length: int) -> bytes:
    output = bytearray()
    counter = 0
    while len(output) < length:
        block = hmac.new(key, nonce + counter.to_bytes(8, "big"), hashlib.sha256).digest()
        output.extend(block)
        counter += 1
    return bytes(output[:length])


def encrypt_employee_password(value: Any) -> str:
    normalized_value = normalize_employee_password(value)
    if not normalized_value:
        return ""

    secret = employee_password_encryption_secret()
    if not secret:
        raise RuntimeError("Employee password encryption key is not configured.")

    key = hashlib.sha256(secret.encode("utf-8")).digest()
    nonce = token_bytes(16)
    plaintext = normalized_value.encode("utf-8")
    keystream = employee_password_keystream(key, nonce, len(plaintext))
    ciphertext = bytes(left ^ right for left, right in zip(plaintext, keystream))
    mac = hmac.new(key, nonce + ciphertext, hashlib.sha256).digest()
    payload = base64.urlsafe_b64encode(nonce + mac + ciphertext).decode("ascii")
    return f"{EMPLOYEE_PASSWORD_ENCRYPTION_PREFIX}{payload}"


def decrypt_employee_password(value: Any) -> str:
    raw = clean_text(value)
    if not raw:
        return ""
    if not raw.startswith(EMPLOYEE_PASSWORD_ENCRYPTION_PREFIX):
        return normalize_employee_password(raw)

    secret = employee_password_encryption_secret()
    if not secret:
        return ""

    encoded = raw.removeprefix(EMPLOYEE_PASSWORD_ENCRYPTION_PREFIX)
    try:
        payload = base64.urlsafe_b64decode(encoded.encode("ascii"))
    except (ValueError, UnicodeEncodeError):
        return ""

    if len(payload) < 48:
        return ""

    nonce = payload[:16]
    mac = payload[16:48]
    ciphertext = payload[48:]
    key = hashlib.sha256(secret.encode("utf-8")).digest()
    expected_mac = hmac.new(key, nonce + ciphertext, hashlib.sha256).digest()
    if not compare_digest(mac, expected_mac):
        return ""

    keystream = employee_password_keystream(key, nonce, len(ciphertext))
    plaintext = bytes(left ^ right for left, right in zip(ciphertext, keystream))
    try:
        return normalize_employee_password(plaintext.decode("utf-8"))
    except UnicodeDecodeError:
        return ""


def normalize_slip_number(value: Any) -> str:
    raw = re.sub(r"\s+", "", clean_text(value)).upper()
    if not raw:
        return ""

    match = re.fullmatch(r"(?:TIC-?)?(\d+)", raw)
    if match:
        return f"TIC-{int(match.group(1)):04d}"

    return raw


def normalize_car_number(value: Any) -> str:
    return re.sub(r"\s+", "", clean_text(value)).upper()


def normalize_phone(value: Any) -> str:
    raw = clean_text(value)
    if not raw:
        return ""

    digits = re.sub(r"\D", "", raw)
    if not digits:
        return ""

    # Default local 10-digit Indian mobile numbers to +91.
    if len(digits) == 10:
        return f"+91{digits}"
    if len(digits) == 11 and digits.startswith("0"):
        return f"+91{digits[1:]}"
    if len(digits) == 12 and digits.startswith("91"):
        return f"+{digits}"
    if raw.startswith("+"):
        return f"+{digits}"
    return digits


def normalize_coordinate(value: Any, *, limit: float) -> str:
    """Return a GPS value as a canonical number, or "" when it is not one.

    Coordinates arrive from the driver form and end up inside the Google Maps
    link shown on the staff dashboard, so they are re-serialized from the parsed
    float instead of echoing the submitted text back.
    """
    raw = clean_text(value)
    if not raw:
        return ""

    try:
        number = float(raw)
    except (TypeError, ValueError):
        return ""

    if not math.isfinite(number) or abs(number) > limit:
        return ""
    return str(number)


def normalize_login_username(value: Any) -> str:
    return re.sub(r"\s+", " ", clean_text(value)).casefold()


def password_is_hashed(value: Any) -> bool:
    return clean_text(value).startswith(("scrypt:", "pbkdf2:", "argon2:"))


def hash_password(value: Any, *, normalizer=clean_text) -> str:
    normalized_value = normalizer(value)
    if not normalized_value:
        raise ValueError("Password is required.")
    return generate_password_hash(normalized_value)


def password_matches(value: Any, stored_value: Any, *, normalizer=clean_text) -> bool:
    normalized_value = normalizer(value)
    stored = clean_text(stored_value)
    if not normalized_value or not stored:
        return False

    if password_is_hashed(stored):
        try:
            return check_password_hash(stored, normalized_value)
        except ValueError:
            return False
    return compare_digest(normalizer(stored), normalized_value)


def normalize_employee_password(value: Any) -> str:
    raw = clean_text(value)
    if not raw:
        return ""

    compact = re.sub(r"\s+", "", raw)
    if not re.fullmatch(r"\+?\d+", compact):
        return raw

    digits = re.sub(r"\D", "", compact)
    if len(digits) == 12 and digits.startswith("91"):
        return digits[2:]
    if len(digits) == 11 and digits.startswith("0"):
        return digits[1:]
    return digits


def employee_visible_password(record: dict[str, Any] | None) -> str:
    item = record or {}
    visible_password = decrypt_employee_password(item.get("passwordEncrypted"))
    if visible_password:
        return visible_password

    visible_password = normalize_employee_password(item.get("password"))
    if visible_password:
        return visible_password

    legacy_password_hash = clean_text(item.get("passwordHash"))
    if legacy_password_hash and not password_is_hashed(legacy_password_hash):
        return normalize_employee_password(legacy_password_hash)
    return ""


def normalize_employee_record(record: dict[str, Any] | None) -> dict[str, str]:
    item = record or {}
    employee_id = clean_text(item.get("id")) or uuid.uuid4().hex
    username = re.sub(r"\s+", " ", clean_text(item.get("username")))
    display_name = clean_text(item.get("displayName") or username)
    visible_password = employee_visible_password(item)
    password_hash = clean_text(item.get("passwordHash"))
    if password_hash and not password_is_hashed(password_hash):
        password_hash = hash_password(password_hash, normalizer=normalize_employee_password)

    if not password_hash and visible_password:
        password_hash = hash_password(visible_password, normalizer=normalize_employee_password)
    return {
        "id": employee_id,
        "username": username,
        "displayName": display_name,
        "passwordHash": password_hash,
        "createdAt": clean_text(item.get("createdAt")),
        "updatedAt": clean_text(item.get("updatedAt")),
    }


def employee_storage_record(record: dict[str, Any]) -> dict[str, str]:
    return {
        "id": clean_text(record.get("id")) or uuid.uuid4().hex,
        "username": clean_text(record.get("username")),
        "displayName": clean_text(record.get("displayName") or record.get("username")),
        "passwordHash": clean_text(record.get("passwordHash")),
        "createdAt": clean_text(record.get("createdAt")),
        "updatedAt": clean_text(record.get("updatedAt")),
    }


def read_employees() -> list[dict[str, str]]:
    raw_employees = read_json(EMPLOYEES_FILE)
    employees = [
        normalize_employee_record(item)
        for item in raw_employees
    ]
    valid_employees = [
        item
        for item in employees
        if item["username"] and item["displayName"]
    ]
    valid_employees.sort(key=lambda item: normalize_login_username(item["displayName"] or item["username"]))

    needs_migration = len(valid_employees) != len(raw_employees) or any(
        clean_text(source.get("id")) != normalized["id"]
        or bool(clean_text(source.get("password")))
        or bool(clean_text(source.get("passwordEncrypted")))
        or clean_text(source.get("passwordHash")) != normalized["passwordHash"]
        or clean_text(source.get("username")) != normalized["username"]
        or clean_text(source.get("displayName") or source.get("username")) != normalized["displayName"]
        for source, normalized in zip(raw_employees, employees)
    )
    if needs_migration:
        write_json(
            EMPLOYEES_FILE,
            [employee_storage_record(item) for item in valid_employees],
            sync_excel=False,
        )
    return valid_employees


def serialize_employee(record: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": clean_text(record.get("id")),
        "username": clean_text(record.get("username")),
        "displayName": clean_text(record.get("displayName") or record.get("username")),
        "createdAt": clean_text(record.get("createdAt")),
        "updatedAt": clean_text(record.get("updatedAt")),
        "passwordConfigured": bool(clean_text(record.get("passwordHash"))),
    }


def build_employee_record(
    payload: dict[str, Any] | None,
    *,
    existing: dict[str, Any] | None = None,
) -> tuple[dict[str, str], str]:
    item = payload or {}
    username = re.sub(r"\s+", " ", clean_text(item.get("username")))
    display_name = clean_text(item.get("displayName") or username)
    normalized_password = normalize_employee_password(item.get("password"))
    visible_password = ""
    password_hash = clean_text(existing.get("passwordHash")) if existing else ""
    if normalized_password:
        password_hash = hash_password(normalized_password, normalizer=normalize_employee_password)

    employee = {
        "id": clean_text(existing.get("id")) if existing else uuid.uuid4().hex,
        "username": username,
        "displayName": display_name,
        "passwordHash": password_hash,
        "createdAt": clean_text(existing.get("createdAt")) if existing else "",
        "updatedAt": clean_text(existing.get("updatedAt")) if existing else "",
    }
    return employee, normalized_password


def driver_phone_from_record(record: dict[str, Any] | None) -> str:
    if not record:
        return ""
    return normalize_phone(
        record.get("driverPhoneNumber")
        or record.get("driverNumber")
        or record.get("phone")
    )


def driver_name_from_record(record: dict[str, Any] | None) -> str:
    if not record:
        return ""
    return clean_text(record.get("driverName") or record.get("driver_name"))


def car_number_from_record(record: dict[str, Any] | None) -> str:
    if not record:
        return ""
    return normalize_car_number(record.get("carNumber") or record.get("car_number"))


def normalize_car_record(record: dict[str, Any] | None) -> dict[str, Any]:
    item = record or {}
    car_number = normalize_car_number(item.get("car_number") or item.get("carNumber"))
    try:
        passengers = max(0, int(item.get("passengers", item.get("capacity", 0)) or 0))
    except (TypeError, ValueError):
        passengers = 0
    try:
        rate_per_km = max(0, float(item.get("ratePerKm", item.get("rate_per_km", 0)) or 0))
    except (TypeError, ValueError):
        rate_per_km = 0
    return {
        "car_number": car_number,
        "driver_name": clean_text(item.get("driver_name") or item.get("driverName")),
        "phone": normalize_phone(
            item.get("phone") or item.get("driverPhoneNumber") or item.get("driverNumber")
        ),
        "id": clean_text(item.get("id")) or uuid.uuid5(uuid.NAMESPACE_URL, "tic-car:" + car_number).hex,
        "model": clean_text(item.get("model") or item.get("carModel")),
        "providerId": clean_text(item.get("providerId")),
        "isActive": item.get("isActive", True) is not False,
        "category": clean_text(item.get("category")),
        "passengers": passengers,
        "ratePerKm": rate_per_km,
        "rateLocal": clean_text(item.get("rateLocal")),
        "ac": item.get("ac", False) is True,
        "amenities": [clean_text(value) for value in item.get("amenities", []) if clean_text(value)] if isinstance(item.get("amenities", []), list) else [],
        "luggage": clean_text(item.get("luggage")),
        "availability": clean_text(item.get("availability")) or ("Available" if item.get("isActive", True) is not False else "Inactive"),
        "maintenanceStatus": clean_text(item.get("maintenanceStatus")),
        "lastServiceDate": clean_text(item.get("lastServiceDate")),
        "odometerKm": max(0, int(item.get("odometerKm", 0) or 0)) if str(item.get("odometerKm", 0) or 0).isdigit() else 0,
        "photoLabel": clean_text(item.get("photoLabel")),
    }


def read_cars() -> list[dict[str, str]]:
    cars = [
        normalize_car_record(item)
        for item in read_json(CARS_FILE)
        if isinstance(item, dict)
    ]
    cars = [item for item in cars if any(item.values())]
    cars.sort(key=lambda item: item["car_number"])
    return cars


def build_car_snapshot(car: dict[str, str]) -> dict[str, str]:
    phone = normalize_phone(car.get("phone"))
    return {
        "carNumber": normalize_car_number(car.get("car_number")),
        "driverName": clean_text(car.get("driver_name")),
        "driverPhoneNumber": phone,
        "driverNumber": phone,
    }


def build_car_snapshot_from_payload(payload: dict[str, Any]) -> dict[str, str]:
    phone = normalize_phone(
        payload.get("driverPhoneNumber")
        or payload.get("driverNumber")
        or payload.get("phone")
    )
    return {
        "carNumber": normalize_car_number(payload.get("carNumber") or payload.get("car_number")),
        "driverName": clean_text(payload.get("driverName") or payload.get("driver_name")),
        "driverPhoneNumber": phone,
        "driverNumber": phone,
    }


def normalize_contact_number(value: Any) -> str:
    raw = clean_text(value)
    digits = re.sub(r"\D", "", raw)
    if len(digits) == 10:
        digits = "91" + digits
    elif len(digits) == 11 and digits.startswith("0"):
        digits = "91" + digits[1:]
    elif len(digits) == 12 and digits.startswith("91"):
        pass
    if not 10 <= len(digits) <= 15:
        return ""
    return "+" + digits if raw.startswith("+") or len(digits) == 12 else digits


def normalize_provider_record(record: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": clean_text(record.get("id")),
        "name": clean_text(record.get("name")),
        "contactNumber": normalize_contact_number(record.get("contactNumber")),
        "isActive": record.get("isActive", True) is not False,
        "createdAt": clean_text(record.get("createdAt")),
        "updatedAt": clean_text(record.get("updatedAt")),
    }


def normalize_driver_record(record: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": clean_text(record.get("id")),
        "name": clean_text(record.get("name")),
        "contactNumber": normalize_contact_number(record.get("contactNumber")),
        "isActive": record.get("isActive", True) is not False,
        "createdAt": clean_text(record.get("createdAt")),
        "updatedAt": clean_text(record.get("updatedAt")),
    }


def provider_workbook_path(provider: dict[str, Any]) -> Path:
    safe_id = re.sub(r"[^A-Za-z0-9_-]", "", clean_text(provider.get("id")))
    return PROVIDER_WORKBOOK_DIR / f"provider-{safe_id}.xlsx"


PROVIDER_WORKBOOK_COLUMNS = [
    ("slipNo", "Duty Slip Number"), ("createdAt", "Created At"),
    ("guestName", "Customer Name"), ("providerName", "Provider Name"),
    ("carNumber", "Car Registration Number"), ("carModel", "Car Model"),
    ("driverName", "Driver Name"), ("driverPhoneNumber", "Driver Phone Number"),
    ("dutyDate", "Journey Date"), ("startTime", "Start Time"),
    ("reportingPlace", "Reporting Place"), ("guestMobile", "Customer Mobile"),
]


def sync_provider_workbook(provider: dict[str, Any], slip: dict[str, Any] | None = None) -> None:
    """Idempotently create/update one provider's separate usage workbook."""
    from openpyxl import Workbook, load_workbook

    PROVIDER_WORKBOOK_DIR.mkdir(parents=True, exist_ok=True)
    path = provider_workbook_path(provider)
    headers = [label for _key, label in PROVIDER_WORKBOOK_COLUMNS]
    with data_lock():
        if path.exists():
            workbook = load_workbook(path)
            sheet = workbook.active
        else:
            workbook = Workbook()
            sheet = workbook.active
            sheet.title = "Provider Usage"
            sheet.append(headers)
        if slip:
            slip_no = clean_text(slip.get("slipNo"))
            row_index = next(
                (row[0].row for row in sheet.iter_rows(min_row=2) if clean_text(row[0].value) == slip_no),
                None,
            )
            row = [slip.get(key, "") for key, _label in PROVIDER_WORKBOOK_COLUMNS]
            if row_index:
                for column, value in enumerate(row, start=1):
                    sheet.cell(row=row_index, column=column, value=value)
            else:
                sheet.append(row)
        sheet.freeze_panes = "A2"
        sheet.auto_filter.ref = sheet.dimensions
        workbook.save(path)
    schedule_google_drive_backup(f"provider workbook {path.name} updated")


def remove_slip_from_provider_workbook(provider: dict[str, Any], slip_no: str) -> None:
    from openpyxl import load_workbook

    path = provider_workbook_path(provider)
    if not path.exists():
        return
    with data_lock():
        workbook = load_workbook(path)
        sheet = workbook.active
        for row in range(sheet.max_row, 1, -1):
            if clean_text(sheet.cell(row=row, column=1).value) == slip_no:
                sheet.delete_rows(row, 1)
        workbook.save(path)
    schedule_google_drive_backup(f"provider workbook {path.name} updated")


def sync_slip_to_provider_workbooks(slip: dict[str, Any]) -> None:
    """Record this slip only in its provider workbook, and update prior one on reassignment."""
    providers = [normalize_provider_record(item) for item in read_json(PROVIDERS_FILE)]
    current_id = clean_text(slip.get("providerId"))
    previous_id = clean_text(slip.get("previousProviderId"))
    targets = [item for item in providers if item.get("id") in {current_id, previous_id} and item.get("id")]
    for provider in targets:
        if provider["id"] == current_id:
            sync_provider_workbook(provider, slip)
        else:
            remove_slip_from_provider_workbook(provider, clean_text(slip.get("slipNo")))


def find_default_provider(providers: list[dict[str, Any]]) -> dict[str, Any] | None:
    return next((p for p in providers if clean_text(p.get("name")).casefold() == "amit sahai" and p.get("isActive") is not False), None)


def ensure_default_provider_record() -> list[dict[str, Any]]:
    """Keep Amit available as the default car owner for the fleet register."""
    with data_lock():
        providers = [normalize_provider_record(item) for item in read_json(PROVIDERS_FILE)]
        amit = next((item for item in providers if clean_text(item.get("name")).casefold() == "amit sahai"), None)
        if amit:
            if amit.get("contactNumber") != "9795903030" or amit.get("isActive") is False:
                amit["contactNumber"] = "9795903030"
                amit["isActive"] = True
                amit["updatedAt"] = timestamp_now()
                write_json(PROVIDERS_FILE, providers, sync_excel=False)
            return providers
        now = timestamp_now()
        providers.append({"id": uuid.uuid4().hex, "name": "Amit Sahai", "contactNumber": "9795903030",
                          "isActive": True, "createdAt": now, "updatedAt": now})
        write_json(PROVIDERS_FILE, providers, sync_excel=False)
        return providers


def driver_token_from_record(record: dict[str, Any] | None) -> str:
    if not record:
        return ""
    # Only legacy records contain the raw token. New records persist a SHA-256
    # digest and return the raw value once, when the link is issued.
    return clean_text(record.get("driverAccessToken"))


def hash_driver_token(token: Any) -> str:
    value = clean_text(token)
    if not value:
        return ""
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def create_driver_access_token() -> tuple[str, str, str]:
    token = token_urlsafe(32)  # 256 bits from the operating-system CSPRNG.
    expires_at = (utc_now() + timedelta(seconds=env_int(
        "DRIVER_ACCESS_TOKEN_TTL_SECONDS", 90 * 24 * 60 * 60, minimum=60
    ))).isoformat(timespec="seconds") + "Z"
    return token, hash_driver_token(token), expires_at


def driver_token_expired(record: dict[str, Any]) -> bool:
    expires_at = clean_text(record.get("driverTokenExpiresAt"))
    if not expires_at:
        return False  # Preserve older links until an owner rotates them.
    try:
        expiry = datetime.fromisoformat(expires_at.replace("Z", "+00:00"))
        if expiry.tzinfo is not None:
            # utc_now() intentionally returns naive UTC for compatibility with
            # the rest of this app. Normalize ISO timestamps to the same form
            # before comparing so valid expiring links do not raise TypeError.
            expiry = expiry.astimezone(timezone.utc).replace(tzinfo=None)
        return expiry <= utc_now()
    except ValueError:
        return True


def tokens_match(stored: str, provided: str) -> bool:
    """Constant-time token check that survives non-ASCII input.

    compare_digest raises TypeError on strings holding non-ASCII characters,
    so a driver link pasted with a stray accented character used to surface as
    a 500 instead of a plain refusal. Comparing the UTF-8 bytes keeps the
    timing guarantee and answers "no" for anything that cannot match.
    """
    if not stored or not provided:
        return False
    return compare_digest(stored.encode("utf-8"), provided.encode("utf-8"))


def ensure_runtime_secrets(logger) -> dict[str, str]:
    ensure_storage()
    secrets_payload = read_json_object(SECRETS_FILE) if SECRETS_FILE.exists() else {}
    generated_password = ""
    bootstrap_admin_disabled = env_flag("DISABLE_BOOTSTRAP_ADMIN")

    env_secret_key = clean_text(os.environ.get("SECRET_KEY"))
    env_admin_username = clean_text(os.environ.get("ADMIN_USERNAME"))
    env_admin_password = clean_text(os.environ.get("ADMIN_PASSWORD"))
    env_admin_password_hash = ""
    if not env_admin_password:
        env_admin_password_hash = clean_text(os.environ.get("ADMIN_PASSWORD_HASH"))
        if env_admin_password_hash and not password_is_hashed(env_admin_password_hash):
            raise RuntimeError(
                "ADMIN_PASSWORD_HASH must be a recognized password hash. "
                "Use ADMIN_PASSWORD for a temporary plain-text password."
            )

    secret_key = env_secret_key or clean_text(secrets_payload.get("secretKey"))
    if not secret_key:
        secret_key = token_urlsafe(48)
    os.environ.setdefault("SECRET_KEY", secret_key)

    admin_username = env_admin_username or clean_text(secrets_payload.get("adminUsername")) or "admin"
    admin_password_hash = env_admin_password_hash
    if not admin_password_hash:
        if env_admin_password:
            admin_password_hash = hash_password(env_admin_password)
        else:
            admin_password_hash = clean_text(secrets_payload.get("adminPasswordHash"))
            if admin_password_hash and not password_is_hashed(admin_password_hash):
                admin_password_hash = hash_password(admin_password_hash)

    if not admin_password_hash:
        if bootstrap_admin_disabled:
            raise RuntimeError(
                "Admin credentials are required when DISABLE_BOOTSTRAP_ADMIN is enabled."
            )
        generated_password = token_urlsafe(12)
        admin_password_hash = hash_password(generated_password)

    next_payload = {
        "secretKey": secret_key,
        "adminUsername": admin_username,
        "adminPasswordHash": admin_password_hash,
    }
    env_managed_secrets = bool(
        env_secret_key and env_admin_username and (env_admin_password_hash or env_admin_password)
    )
    if not env_managed_secrets and secrets_payload != next_payload:
        write_json_object(SECRETS_FILE, next_payload)

    if generated_password:
        logger.warning(
            "Generated bootstrap admin credentials. Username: %s Password: %s",
            admin_username,
            generated_password,
        )

    return next_payload


def ensure_slip_tokens() -> None:
    slips = read_json(SLIPS_FILE)
    next_slips: list[dict[str, Any]] = []
    needs_write = False

    for slip in slips:
        normalized_slip = dict(slip)
        normalized_number = normalize_slip_number(slip.get("slipNo"))
        if normalized_number and normalized_number != slip.get("slipNo"):
            normalized_slip["slipNo"] = normalized_number
            needs_write = True

        token = clean_text(slip.get("driverAccessToken"))
        token_hash = clean_text(slip.get("driverTokenHash"))
        if token and not token_hash:
            # One-time migration: keep existing driver URLs valid while
            # removing the reusable bearer token from JSON/MySQL payloads.
            normalized_slip["driverTokenHash"] = hash_driver_token(token)
            normalized_slip.setdefault("driverTokenExpiresAt", "")
            normalized_slip.setdefault("driverTokenRevokedAt", "")
            normalized_slip.pop("driverAccessToken", None)
            needs_write = True
        elif not token_hash:
            # Old rows without a token remain reachable only after an
            # authorized staff member issues a fresh link.
            if "driverTokenHash" not in normalized_slip:
                normalized_slip["driverTokenHash"] = ""
                needs_write = True
        elif token:
            normalized_slip.pop("driverAccessToken", None)
            needs_write = True
        for field in ("driverTokenExpiresAt", "driverTokenRevokedAt"):
            if field not in normalized_slip:
                normalized_slip[field] = ""
                needs_write = True
        next_slips.append(normalized_slip)

    if needs_write:
        write_json(SLIPS_FILE, next_slips)


def has_opening_submission(record: dict[str, Any] | None) -> bool:
    if not record:
        return False
    return bool(clean_text(record.get("startMeter")) and clean_text(record.get("openingImage")))


def is_submission_completed(record: dict[str, Any] | None) -> bool:
    if not record:
        return False
    return bool(
        clean_text(record.get("closeDate"))
        and clean_text(record.get("closeTime"))
        and clean_text(record.get("closeMeter"))
        and clean_text(record.get("closingImage"))
    )


def submission_status_from_record(record: dict[str, Any] | None) -> str:
    if not record:
        return "pending"

    explicit_status = clean_text(record.get("submissionStatus")).lower().replace(" ", "_")
    if explicit_status in {"opening_saved", "completed"}:
        return explicit_status
    if is_submission_completed(record):
        return "completed"
    if has_opening_submission(record):
        return "opening_saved"
    return "pending"


def normalize_submission_locations(
    record: dict[str, Any] | None,
    submission_status: str | None = None,
) -> dict[str, str]:
    item = record or {}
    status = submission_status or submission_status_from_record(item)

    opening_latitude = clean_text(
        item.get("openingLatitude")
        or (item.get("latitude") if status != "completed" else "")
    )
    opening_longitude = clean_text(
        item.get("openingLongitude")
        or (item.get("longitude") if status != "completed" else "")
    )
    opening_address = clean_text(
        item.get("openingAddress")
        or (item.get("address") if status != "completed" else "")
    )
    opening_city = clean_text(
        item.get("openingCity")
        or (item.get("city") if status != "completed" else "")
    )

    closing_latitude = clean_text(
        item.get("closingLatitude")
        or (item.get("latitude") if status == "completed" else "")
    )
    closing_longitude = clean_text(
        item.get("closingLongitude")
        or (item.get("longitude") if status == "completed" else "")
    )
    closing_address = clean_text(
        item.get("closingAddress")
        or (item.get("address") if status == "completed" else "")
    )
    closing_city = clean_text(
        item.get("closingCity")
        or (item.get("city") if status == "completed" else "")
    )

    latitude = clean_text(item.get("latitude") or closing_latitude or opening_latitude)
    longitude = clean_text(item.get("longitude") or closing_longitude or opening_longitude)
    address = clean_text(item.get("address") or closing_address or opening_address)
    city = clean_text(item.get("city") or closing_city or opening_city)

    return {
        "latitude": latitude,
        "longitude": longitude,
        "address": address,
        "city": city,
        "openingLatitude": opening_latitude,
        "openingLongitude": opening_longitude,
        "openingAddress": opening_address,
        "openingCity": opening_city,
        "closingLatitude": closing_latitude,
        "closingLongitude": closing_longitude,
        "closingAddress": closing_address,
        "closingCity": closing_city,
    }


def normalize_driver_submission(record: dict[str, Any] | None) -> dict[str, Any] | None:
    if not record:
        return None

    submission_status = submission_status_from_record(record)
    location_fields = normalize_submission_locations(record, submission_status)

    return {
        "slipNo": normalize_slip_number(record.get("slipNo")),
        "guestName": clean_text(record.get("guestName")),
        "guestMobile": normalize_phone(record.get("guestMobile")),
        "carNumber": car_number_from_record(record),
        "driverName": driver_name_from_record(record),
        "driverPhoneNumber": driver_phone_from_record(record),
        "driverNumber": driver_phone_from_record(record),
        "submissionStatus": submission_status,
        "dutyDate": clean_text(record.get("dutyDate")),
        "startTime": clean_text(record.get("startTime")),
        "reportingPlace": clean_text(record.get("reportingPlace")),
        "startMeter": record.get("startMeter", ""),
        "closeDate": clean_text(record.get("closeDate")),
        "closeTime": clean_text(record.get("closeTime")),
        "closeMeter": record.get("closeMeter", ""),
        "openingImage": clean_text(record.get("openingImage")),
        "closingImage": clean_text(record.get("closingImage")),
        "timestamp": clean_text(record.get("timestamp")),
        **location_fields,
        "openingSavedAt": clean_text(
            record.get("openingSavedAt") or record.get("updatedAt") or record.get("submittedAt")
        ),
        "updatedAt": clean_text(record.get("updatedAt") or record.get("submittedAt")),
        "submittedAt": clean_text(record.get("submittedAt")),
    }


def build_submission_snapshot_from_slip(slip: dict[str, Any]) -> dict[str, Any]:
    return {
        "slipNo": slip["slipNo"],
        "carNumber": car_number_from_record(slip),
        "driverName": driver_name_from_record(slip),
        "driverPhoneNumber": driver_phone_from_record(slip),
        "guestName": slip["guestName"],
        "guestMobile": slip["guestMobile"],
        "driverNumber": driver_phone_from_record(slip),
        "dutyDate": slip["dutyDate"],
        "startTime": slip["startTime"],
        "reportingPlace": slip["reportingPlace"],
    }


def sort_submissions(records: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return sorted(
        records,
        key=lambda item: item.get("submittedAt") or item.get("updatedAt") or "",
        reverse=True,
    )


def driver_access_allowed(slip: dict[str, Any] | None, provided_token: Any) -> bool:
    if not slip:
        return False

    if clean_text(slip.get("driverTokenRevokedAt")) or driver_token_expired(slip):
        return False
    provided = clean_text(provided_token)
    if not provided:
        return False
    stored_hash = clean_text(slip.get("driverTokenHash"))
    if stored_hash:
        return tokens_match(stored_hash, hash_driver_token(provided))
    # Compatibility for signed recovery grants and old records that have not
    # yet passed through ensure_slip_tokens().
    return tokens_match(driver_token_from_record(slip), provided)


def find_slip_by_driver_token(provided_token: Any) -> dict[str, Any] | None:
    token = clean_text(provided_token)
    token_hash = hash_driver_token(token)
    if not token_hash:
        return None
    if MYSQL_STORAGE:
        try:
            slip = MYSQL_STORAGE.get_slip_by_driver_token_hash(token_hash)
        except DatabaseStorageError as exc:
            raise StorageError("Unable to look up the driver link in MySQL.") from exc
        return slip if driver_access_allowed(slip, token) else None
    for slip in read_active_slips():
        stored_hash = clean_text(slip.get("driverTokenHash"))
        if stored_hash and tokens_match(stored_hash, token_hash):
            return slip if driver_access_allowed(slip, token) else None
        # Legacy fallback supports old links until their slip is migrated.
        if driver_access_allowed(slip, token):
            return slip
    return None


def timestamp_now() -> str:
    return utc_now().isoformat(timespec="seconds") + "Z"


def parse_image_timestamp(value: Any) -> datetime:
    raw = clean_text(value)
    if not raw:
        return utc_now()

    normalized = raw.replace("Z", "+00:00")
    try:
        return datetime.fromisoformat(normalized)
    except ValueError:
        pass

    try:
        return datetime.strptime(raw, "%Y-%m-%d")
    except ValueError:
        return utc_now()


def normalize_image_slip_label(value: Any) -> str:
    normalized = normalize_slip_number(value)
    match = re.fullmatch(r"TIC-(\d{4})", normalized)
    if match:
        return normalized

    digits = re.search(r"(\d+)", clean_text(value))
    if digits:
        return f"TIC-{int(digits.group(1)):04d}"

    return "UNKNOWN"


def build_image_destination(prefix: str, slip_no: str, captured_at: Any, extension: str) -> Path:
    image_timestamp = parse_image_timestamp(captured_at)
    month_folder = image_timestamp.strftime("%Y-%m")
    date_label = image_timestamp.strftime("%Y-%m-%d")
    safe_slip_no = secure_filename(normalize_image_slip_label(slip_no)) or "UNKNOWN"
    target_dir = IMAGE_UPLOADS_DIR / month_folder / safe_slip_no
    target_dir.mkdir(parents=True, exist_ok=True)

    file_stem = f"{prefix}_{safe_slip_no}_{date_label}_{uuid.uuid4().hex[:10]}"
    destination = target_dir / f"{file_stem}{extension}"
    return destination


def resolve_upload_path(file_url: str | None) -> Path | None:
    normalized_url = clean_text(file_url).split("?", 1)[0].replace("\\", "/")
    if not normalized_url:
        return None

    if "/uploads/" in normalized_url:
        relative_path = normalized_url.split("/uploads/", 1)[1]
    else:
        relative_path = normalized_url.lstrip("/")
    if not relative_path:
        return None

    uploads_root = UPLOADS_DIR.resolve()
    target = (UPLOADS_DIR / Path(relative_path)).resolve()
    try:
        target.relative_to(uploads_root)
    except ValueError:
        return None
    return target


def safe_next_path(value: str) -> str:
    target = clean_text(value) or "/"
    if not target.startswith("/") or target.startswith("//"):
        return "/"
    return target


def current_request_path() -> str:
    return request.full_path.rstrip("?")


def application_script_root() -> str:
    """Return one canonical mount prefix for standalone and proxy deployments.

    Vercel can carry the requested mount path in ASGI ``root_path``, then
    Starlette's mount adds it again for this WSGI child. Collapse that duplicate
    so Flask redirects and generated asset URLs keep one ``/duty-slip``.
    """
    configured_prefix = clean_text(os.getenv("DUTY_SLIP_MOUNT_PREFIX"))
    if configured_prefix:
        return "/" + configured_prefix.strip("/")

    prefix = clean_text(request.script_root).rstrip("/")
    mount = "/duty-slip"
    while prefix.endswith(mount + mount):
        prefix = prefix[: -len(mount)]
    return prefix


def excel_column_name(index: int) -> str:
    name = ""
    current = index
    while current > 0:
        current, remainder = divmod(current - 1, 26)
        name = chr(65 + remainder) + name
    return name


def xml_safe_text(value: Any) -> str:
    text = clean_text(value)
    text = re.sub(r"[\x00-\x08\x0B\x0C\x0E-\x1F]", "", text)
    return xml_escape(text)


def build_excel_hyperlink(value: Any, target: str) -> dict[str, str]:
    return {
        "type": "hyperlink",
        "value": clean_text(value),
        "target": clean_text(target),
    }


def build_excel_cell(column_index: int, row_index: int, value: Any) -> str:
    reference = f"{excel_column_name(column_index)}{row_index}"

    if isinstance(value, dict) and value.get("type") == "hyperlink":
        return (
            f'<c r="{reference}" t="inlineStr">'
            f'<is><t xml:space="preserve">{xml_safe_text(value.get("value"))}</t></is>'
            f"</c>"
        )

    return (
        f'<c r="{reference}" t="inlineStr">'
        f'<is><t xml:space="preserve">{xml_safe_text(value)}</t></is>'
        f"</c>"
    )


def build_excel_sheet_xml(headers: list[str], rows: list[list[Any]]) -> tuple[str, str]:
    xml_rows: list[str] = []
    hyperlinks: list[str] = []
    hyperlink_relationships: list[str] = []
    hyperlink_index = 1
    all_rows = [headers, *rows]

    for row_index, row_values in enumerate(all_rows, start=1):
        row_cells: list[str] = []
        for column_index, value in enumerate(row_values, start=1):
            row_cells.append(build_excel_cell(column_index, row_index, value))
            if (
                row_index > 1
                and isinstance(value, dict)
                and value.get("type") == "hyperlink"
                and clean_text(value.get("target"))
            ):
                reference = f"{excel_column_name(column_index)}{row_index}"
                relationship_id = f"rId{hyperlink_index}"
                hyperlinks.append(f'<hyperlink ref="{reference}" r:id="{relationship_id}"/>')
                hyperlink_relationships.append(
                    f'<Relationship Id="{relationship_id}" '
                    'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" '
                    f'Target="{xml_safe_text(value.get("target"))}" TargetMode="External"/>'
                )
                hyperlink_index += 1
        cells = "".join(row_cells)
        xml_rows.append(f'<row r="{row_index}">{cells}</row>')

    hyperlinks_xml = f"<hyperlinks>{''.join(hyperlinks)}</hyperlinks>" if hyperlinks else ""
    worksheet_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        "<sheetData>"
        f"{''.join(xml_rows)}"
        "</sheetData>"
        f"{hyperlinks_xml}"
        "</worksheet>"
    )
    relationships_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        f"{''.join(hyperlink_relationships)}"
        "</Relationships>"
        if hyperlink_relationships
        else ""
    )
    return worksheet_xml, relationships_xml


def normalize_excel_base_url(base_url: str | None = None) -> str:
    raw = clean_text(base_url) or clean_text(os.environ.get("PUBLIC_BASE_URL"))
    if not raw:
        return ""
    if "://" not in raw:
        raw = f"https://{raw}"
    return raw.rstrip("/") + "/"


def build_public_file_url(path: Any, base_url: str | None = None) -> str:
    cleaned_path = clean_text(path)
    normalized_base_url = normalize_excel_base_url(base_url)
    if not cleaned_path:
        return ""
    if cleaned_path.startswith(("http://", "https://")):
        return cleaned_path
    if not normalized_base_url:
        return cleaned_path
    relative_path = posixpath.normpath("/" + cleaned_path.lstrip("/"))
    return urljoin(normalized_base_url, relative_path.lstrip("/"))


def build_sheet_rows(
    records: list[dict[str, Any]],
    columns: list[tuple[str, str]],
    *,
    base_url: str | None = None,
    hyperlink_keys: set[str] | None = None,
) -> list[list[Any]]:
    hyperlink_keys = hyperlink_keys or set()
    rows: list[list[Any]] = []

    for record in records:
        row_values: list[Any] = []
        for key, _label in columns:
            value = record.get(key, "")
            if key in hyperlink_keys:
                target = build_public_file_url(value, base_url)
                row_values.append(build_excel_hyperlink(target, target) if target else "")
            else:
                row_values.append(value)
        rows.append(row_values)

    return rows


def write_excel_workbook(
    destination: Path,
    sheets: list[tuple[str, list[str], list[list[Any]]]],
) -> None:
    destination.parent.mkdir(parents=True, exist_ok=True)
    temp_path = destination.with_suffix(f"{destination.suffix}.tmp")

    content_overrides = "".join(
        f'<Override PartName="/xl/worksheets/sheet{index}.xml" '
        'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        for index, _sheet in enumerate(sheets, start=1)
    )
    workbook_sheets = "".join(
        f'<sheet name="{xml_safe_text(sheet_name)}" sheetId="{index}" r:id="rId{index}"/>'
        for index, (sheet_name, _headers, _rows) in enumerate(sheets, start=1)
    )
    workbook_rels = "".join(
        f'<Relationship Id="rId{index}" '
        'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" '
        f'Target="worksheets/sheet{index}.xml"/>'
        for index, _sheet in enumerate(sheets, start=1)
    )
    heading_pairs = (
        '<vt:vector size="2" baseType="variant">'
        "<vt:variant><vt:lpstr>Worksheets</vt:lpstr></vt:variant>"
        f"<vt:variant><vt:i4>{len(sheets)}</vt:i4></vt:variant>"
        "</vt:vector>"
    )
    titles_of_parts = "".join(
        f"<vt:lpstr>{xml_safe_text(sheet_name)}</vt:lpstr>"
        for sheet_name, _headers, _rows in sheets
    )
    timestamp = utc_now().strftime("%Y-%m-%dT%H:%M:%SZ")

    with zipfile.ZipFile(temp_path, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        archive.writestr(
            "[Content_Types].xml",
            (
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
                '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
                '<Default Extension="xml" ContentType="application/xml"/>'
                '<Override PartName="/xl/workbook.xml" '
                'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
                '<Override PartName="/docProps/core.xml" '
                'ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>'
                '<Override PartName="/docProps/app.xml" '
                'ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>'
                f"{content_overrides}"
                "</Types>"
            ),
        )
        archive.writestr(
            "_rels/.rels",
            (
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
                '<Relationship Id="rId1" '
                'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" '
                'Target="xl/workbook.xml"/>'
                '<Relationship Id="rId2" '
                'Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" '
                'Target="docProps/core.xml"/>'
                '<Relationship Id="rId3" '
                'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" '
                'Target="docProps/app.xml"/>'
                "</Relationships>"
            ),
        )
        archive.writestr(
            "docProps/core.xml",
            (
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                '<cp:coreProperties '
                'xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" '
                'xmlns:dc="http://purl.org/dc/elements/1.1/" '
                'xmlns:dcterms="http://purl.org/dc/terms/" '
                'xmlns:dcmitype="http://purl.org/dc/dcmitype/" '
                'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">'
                "<dc:creator>Travel Info Center</dc:creator>"
                "<cp:lastModifiedBy>Travel Info Center</cp:lastModifiedBy>"
                f'<dcterms:created xsi:type="dcterms:W3CDTF">{timestamp}</dcterms:created>'
                f'<dcterms:modified xsi:type="dcterms:W3CDTF">{timestamp}</dcterms:modified>'
                "</cp:coreProperties>"
            ),
        )
        archive.writestr(
            "docProps/app.xml",
            (
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" '
                'xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">'
                "<Application>Travel Info Center</Application>"
                f"<HeadingPairs>{heading_pairs}</HeadingPairs>"
                f'<TitlesOfParts><vt:vector size="{len(sheets)}" baseType="lpstr">{titles_of_parts}</vt:vector></TitlesOfParts>'
                "</Properties>"
            ),
        )
        archive.writestr(
            "xl/workbook.xml",
            (
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
                'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
                f"<sheets>{workbook_sheets}</sheets>"
                "</workbook>"
            ),
        )
        archive.writestr(
            "xl/_rels/workbook.xml.rels",
            (
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
                f"{workbook_rels}"
                "</Relationships>"
            ),
        )

        for index, (_sheet_name, headers, rows) in enumerate(sheets, start=1):
            sheet_xml, relationships_xml = build_excel_sheet_xml(headers, rows)
            archive.writestr(
                f"xl/worksheets/sheet{index}.xml",
                sheet_xml,
            )
            if relationships_xml:
                archive.writestr(
                    f"xl/worksheets/_rels/sheet{index}.xml.rels",
                    relationships_xml,
                )

    temp_path.replace(destination)


def parse_month_from_values(*values: Any) -> tuple[int, int]:
    for value in values:
        raw = clean_text(value)
        if not raw:
            continue
        match = re.match(r"^(\d{4})-(\d{2})", raw)
        if match:
            year = int(match.group(1))
            month = int(match.group(2))
            if 1 <= month <= 12:
                return year, month
    now = utc_now()
    return now.year, now.month


def request_month_year() -> tuple[int, int]:
    now = utc_now()
    raw_year = clean_text(request.args.get("year"))
    raw_month = clean_text(request.args.get("month"))
    if not raw_year and not raw_month:
        return now.year, now.month

    try:
        year = int(raw_year)
        month = int(raw_month)
    except ValueError as exc:
        raise ValueError("Please select a valid month and year.") from exc

    if year < 2000 or year > 2100 or month < 1 or month > 12:
        raise ValueError("Please select a valid month and year.")
    return year, month


def record_month_key(record: dict[str, Any], *date_keys: str) -> tuple[int, int]:
    values = [record.get(key) for key in date_keys]
    return parse_month_from_values(*values)


# A duty files under the month the work STARTED -- the moment the driver saved
# the opening details. A duty that runs from 15 July to November stays in July,
# and a slip written up for 2 August but actually started in July belongs to
# July. The planned duty date only decides the month while a slip is still
# waiting for its driver, because nothing has started yet.
SUBMISSION_START_KEYS = ("openingSavedAt", "timestamp", "dutyDate", "submittedAt")
PENDING_SLIP_MONTH_KEYS = ("dutyDate", "createdAt")


def submission_start_value(submission: dict[str, Any] | None) -> str:
    """The first usable date marking when the duty actually began."""
    if not isinstance(submission, dict):
        return ""
    for key in SUBMISSION_START_KEYS:
        raw = clean_text(submission.get(key))
        if re.match(r"^\d{4}-\d{2}", raw):
            return raw
    return ""


def slip_month_key(
    slip: dict[str, Any],
    submission: dict[str, Any] | None = None,
) -> tuple[int, int]:
    started = submission_start_value(
        submission if isinstance(submission, dict) else slip.get("driverSubmission")
    )
    if started:
        return parse_month_from_values(started)
    return record_month_key(slip, *PENDING_SLIP_MONTH_KEYS)


def submission_month_key(submission: dict[str, Any]) -> tuple[int, int]:
    return record_month_key(submission, *SUBMISSION_START_KEYS)


def monthly_excel_path(year: int, month: int) -> Path:
    month_name = MONTH_FOLDER_NAMES[month - 1]
    return DATA_DIR / str(year) / month_name / f"{MONTHLY_EXCEL_FILE_PREFIX}_{year}-{month:02d}.xlsx"


def existing_monthly_workbook_months() -> set[tuple[int, int]]:
    """Months that already have a duty-slip workbook written to disk."""
    months: set[tuple[int, int]] = set()
    for path in DATA_DIR.glob(f"*/*/{MONTHLY_EXCEL_FILE_PREFIX}_*.xlsx"):
        match = re.search(r"_(\d{4})-(\d{2})\.xlsx$", path.name)
        if match:
            month = int(match.group(2))
            if 1 <= month <= 12:
                months.add((int(match.group(1)), month))
    return months


def monthly_fleet_excel_path(year: int, month: int) -> Path:
    month_name = MONTH_FOLDER_NAMES[month - 1]
    return DATA_DIR / str(year) / month_name / f"{MONTHLY_FLEET_EXCEL_FILE_PREFIX}_{year}-{month:02d}.xlsx"


def monthly_employees_excel_path(year: int, month: int) -> Path:
    month_name = MONTH_FOLDER_NAMES[month - 1]
    return DATA_DIR / str(year) / month_name / f"{MONTHLY_EMPLOYEES_EXCEL_FILE_PREFIX}_{year}-{month:02d}.xlsx"


def discover_monthly_excel_files() -> list[Path]:
    if not DATA_DIR.exists():
        return []
    monthly_files = [
        path
        for path in DATA_DIR.rglob(f"{MONTHLY_EXCEL_FILE_PREFIX}_*.xlsx")
        if path.is_file()
    ]

    def file_month_key(path: Path) -> tuple[int, int, str]:
        match = re.search(r"(\d{4})-(\d{2})", path.name)
        if match:
            return int(match.group(1)), int(match.group(2)), path.as_posix()
        return 0, 0, path.as_posix()

    return sorted(monthly_files, key=file_month_key)


def discover_excel_files_by_prefix(prefix: str) -> list[Path]:
    if not DATA_DIR.exists():
        return []
    return sorted(
        path
        for path in DATA_DIR.rglob(f"{prefix}_*.xlsx")
        if path.is_file()
    )


def row_record_from_headers(
    headers: list[str],
    row: list[str],
    columns: list[tuple[str, str]],
) -> dict[str, str]:
    label_to_key = {label: key for key, label in columns}
    record: dict[str, str] = {}
    for index, header in enumerate(headers):
        key = label_to_key.get(header)
        if key:
            record[key] = clean_text(row[index] if index < len(row) else "")
    return record


def read_excel_workbook(path: Path) -> dict[str, list[dict[str, str]]]:
    if not path.exists():
        return {}

    namespace = {
        "main": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
        "rel": "http://schemas.openxmlformats.org/package/2006/relationships",
        "officeRel": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    }

    try:
        with zipfile.ZipFile(path) as archive:
            workbook_xml = ElementTree.fromstring(archive.read("xl/workbook.xml"))
            rels_xml = ElementTree.fromstring(archive.read("xl/_rels/workbook.xml.rels"))
            rel_targets = {
                rel.attrib.get("Id", ""): rel.attrib.get("Target", "")
                for rel in rels_xml.findall("rel:Relationship", namespace)
            }
            sheets: dict[str, list[dict[str, str]]] = {}
            for sheet in workbook_xml.findall("main:sheets/main:sheet", namespace):
                sheet_name = clean_text(sheet.attrib.get("name"))
                relation_id = sheet.attrib.get(
                    "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id",
                    "",
                )
                target = rel_targets.get(relation_id)
                if not sheet_name or not target:
                    continue

                sheet_path = posixpath.normpath(f"xl/{target}")
                sheet_xml = ElementTree.fromstring(archive.read(sheet_path))
                parsed_rows: list[list[str]] = []
                for row_xml in sheet_xml.findall("main:sheetData/main:row", namespace):
                    row_values: list[str] = []
                    for cell in row_xml.findall("main:c", namespace):
                        text_node = cell.find("main:is/main:t", namespace)
                        row_values.append(text_node.text if text_node is not None and text_node.text else "")
                    parsed_rows.append(row_values)

                if not parsed_rows:
                    sheets[sheet_name] = []
                    continue
                headers = [clean_text(value) for value in parsed_rows[0]]
                sheets[sheet_name] = [
                    dict(zip(headers, row + [""] * max(0, len(headers) - len(row))))
                    for row in parsed_rows[1:]
                ]
            return sheets
    except (KeyError, OSError, zipfile.BadZipFile, ElementTree.ParseError):
        return {}


def excel_sheet_records(
    workbook: dict[str, list[dict[str, str]]],
    sheet_name: str,
    columns: list[tuple[str, str]],
) -> list[dict[str, str]]:
    label_to_key = {label: key for key, label in columns}
    records: list[dict[str, str]] = []
    for row in workbook.get(sheet_name, []):
        record = {
            key: clean_text(row.get(label))
            for label, key in label_to_key.items()
        }
        if any(record.values()):
            records.append(record)
    return records


def merge_unique_records(
    existing: list[dict[str, Any]],
    incoming: list[dict[str, Any]],
    key_name: str,
) -> tuple[list[dict[str, Any]], bool]:
    merged = list(existing)
    index_by_key = {clean_text(item.get(key_name)): position for position, item in enumerate(merged)}
    changed = False
    for record in incoming:
        key = clean_text(record.get(key_name))
        if not key:
            continue
        if key in index_by_key:
            existing_record = merged[index_by_key[key]]
            next_record = {**existing_record, **{k: v for k, v in record.items() if clean_text(v)}}
            if next_record != existing_record:
                merged[index_by_key[key]] = next_record
                changed = True
        else:
            index_by_key[key] = len(merged)
            merged.append(record)
            changed = True
    return merged, changed


def read_json_cache_or_empty(file_path: Path) -> list[dict[str, Any]]:
    try:
        return read_json(file_path)
    except StorageError:
        return []


def restore_json_cache_from_monthly_excels() -> None:
    if mysql_storage_enabled():
        return
    monthly_files = discover_monthly_excel_files()
    fleet_files = discover_excel_files_by_prefix(MONTHLY_FLEET_EXCEL_FILE_PREFIX)
    employee_files = discover_excel_files_by_prefix(MONTHLY_EMPLOYEES_EXCEL_FILE_PREFIX)
    if not monthly_files and not fleet_files and not employee_files:
        return

    cars_from_excel: list[dict[str, Any]] = []
    employees_from_excel: list[dict[str, Any]] = []
    slips_from_excel: list[dict[str, Any]] = []
    submissions_from_excel: list[dict[str, Any]] = []

    for workbook_path in fleet_files:
        workbook = read_excel_workbook(workbook_path)
        cars_from_excel.extend(
            normalize_car_record(item)
            for item in excel_sheet_records(workbook, "Fleet", CAR_EXPORT_COLUMNS)
        )

    for workbook_path in employee_files:
        workbook = read_excel_workbook(workbook_path)
        employees_from_excel.extend(
            employee_storage_record(item)
            for item in excel_sheet_records(workbook, "Employees", EMPLOYEE_EXPORT_COLUMNS)
        )

    for workbook_path in monthly_files:
        workbook = read_excel_workbook(workbook_path)
        # Backward compatibility for older monthly workbooks that included these sheets.
        cars_from_excel.extend(
            normalize_car_record(item)
            for item in excel_sheet_records(workbook, "Fleet", CAR_EXPORT_COLUMNS)
        )
        employees_from_excel.extend(
            employee_storage_record(item)
            for item in excel_sheet_records(workbook, "Employees", EMPLOYEE_EXPORT_COLUMNS)
        )
        slips_from_excel.extend(
            {
                **item,
                "slipNo": normalize_slip_number(item.get("slipNo")),
                "carNumber": normalize_car_number(item.get("carNumber")),
                "driverPhoneNumber": normalize_phone(item.get("driverPhoneNumber")),
                "driverNumber": normalize_phone(item.get("driverPhoneNumber")),
                "guestMobile": normalize_phone(item.get("guestMobile")),
                "driverSubmission": None,
            }
            for item in excel_sheet_records(workbook, "Slips", SLIP_EXPORT_COLUMNS)
        )
        submissions_from_excel.extend(
            normalize_driver_submission(item) or {}
            for item in excel_sheet_records(workbook, "Submissions", SUBMISSION_EXPORT_COLUMNS)
        )

    with data_lock():
        cars, cars_changed = merge_unique_records(read_json_cache_or_empty(CARS_FILE), cars_from_excel, "car_number")
        employees, employees_changed = merge_unique_records(
            read_json_cache_or_empty(EMPLOYEES_FILE),
            employees_from_excel,
            "username",
        )
        slips, slips_changed = merge_unique_records(read_json_cache_or_empty(SLIPS_FILE), slips_from_excel, "slipNo")
        submissions, submissions_changed = merge_unique_records(
            read_json_cache_or_empty(SUBMISSIONS_FILE),
            [item for item in submissions_from_excel if item],
            "slipNo",
        )

        submission_map = {
            item["slipNo"]: item
            for item in submissions
            if clean_text(item.get("slipNo"))
        }
        next_slips = []
        for slip in slips:
            slip_no = clean_text(slip.get("slipNo"))
            submission = normalize_driver_submission(slip.get("driverSubmission") or submission_map.get(slip_no))
            next_slips.append({**slip, "driverSubmission": submission})
        if next_slips != slips:
            slips = next_slips
            slips_changed = True

        if cars_changed:
            write_json(CARS_FILE, read_cars_from_payload(cars), sync_excel=False)
        if employees_changed:
            write_json(EMPLOYEES_FILE, employees, sync_excel=False)
        if submissions_changed:
            write_json(SUBMISSIONS_FILE, sort_submissions(submissions), sync_excel=False)
        if slips_changed:
            write_json(SLIPS_FILE, slips, sync_excel=False)


def read_cars_from_payload(payload: list[dict[str, Any]]) -> list[dict[str, str]]:
    cars = [
        normalize_car_record(item)
        for item in payload
        if isinstance(item, dict)
    ]
    cars = [item for item in cars if any(item.values())]
    cars.sort(key=lambda item: item["car_number"])
    return cars


def monthly_workbook_sheets(
    *,
    slips: list[dict[str, Any]],
    submissions: list[dict[str, Any]],
    providers: list[dict[str, Any]] | None = None,
    base_url: str | None = None,
) -> list[tuple[str, list[str], list[list[Any]]]]:
    submission_map = {item["slipNo"]: item for item in submissions if clean_text(item.get("slipNo"))}
    combined_rows = [
        build_combined_record(slip, slip.get("driverSubmission") or submission_map.get(slip["slipNo"]))
        for slip in slips
    ]
    sheets = [
        (
            "Slips",
            [label for _key, label in SLIP_EXPORT_COLUMNS],
            build_sheet_rows(slips, SLIP_EXPORT_COLUMNS),
        ),
        (
            "Submissions",
            [label for _key, label in SUBMISSION_EXPORT_COLUMNS],
            build_sheet_rows(
                submissions,
                SUBMISSION_EXPORT_COLUMNS,
                base_url=base_url,
                hyperlink_keys={"openingImage", "closingImage"},
            ),
        ),
        (
            "Combined Records",
            [label for _key, label in COMBINED_EXPORT_COLUMNS],
            build_sheet_rows(
                combined_rows,
                COMBINED_EXPORT_COLUMNS,
                base_url=base_url,
                hyperlink_keys={"openingImage", "closingImage"},
            ),
        ),
    ]
    used_names: set[str] = set()
    for provider in providers or []:
        provider_id = clean_text(provider.get("id"))
        provider_name = clean_text(provider.get("name")) or "Provider"
        if not provider_id:
            continue
        sheet_name = re.sub(r"[\\/*?:\[\]]", " ", f"Provider - {provider_name}").strip(" '")[:31] or "Provider"
        if sheet_name.casefold() in used_names:
            sheet_name = f"{sheet_name[:24]} {provider_id[:6]}"[:31]
        used_names.add(sheet_name.casefold())
        provider_rows = [row for row in combined_rows if clean_text(row.get("providerId")) == provider_id]
        sheets.append((
            sheet_name,
            [label for _key, label in COMBINED_EXPORT_COLUMNS],
            build_sheet_rows(provider_rows, COMBINED_EXPORT_COLUMNS, base_url=base_url,
                             hyperlink_keys={"openingImage", "closingImage"}),
        ))
    return sheets


def write_monthly_excel_workbooks(
    *,
    cars: list[dict[str, Any]],
    employees: list[dict[str, Any]],
    slips: list[dict[str, Any]],
    submissions: list[dict[str, Any]],
    base_url: str | None = None,
) -> None:
    providers = [normalize_provider_record(item) for item in read_json(PROVIDERS_FILE)]
    submission_by_slip = {item["slipNo"]: item for item in submissions if item.get("slipNo")}

    def month_of(slip: dict[str, Any]) -> tuple[int, int]:
        return slip_month_key(slip, submission_by_slip.get(slip.get("slipNo")))

    month_keys: set[tuple[int, int]] = {month_of(slip) for slip in slips}
    month_keys.update(submission_month_key(submission) for submission in submissions)
    # Also rewrite months that already have a workbook on disk. A record whose
    # duty date moves it to another month would otherwise leave the old month's
    # workbook behind, still listing a slip that no longer belongs to it.
    month_keys.update(existing_monthly_workbook_months())

    for year, month in sorted(month_keys):
        monthly_slips = [slip for slip in slips if month_of(slip) == (year, month)]
        monthly_submissions = [
            submission
            for submission in submissions
            if submission_month_key(submission) == (year, month)
        ]
        write_excel_workbook(
            monthly_excel_path(year, month),
            monthly_workbook_sheets(
                slips=monthly_slips,
                submissions=monthly_submissions,
                providers=providers,
                base_url=base_url,
            ),
        )

    if cars or employees:
        year, month = parse_month_from_values(timestamp_now())
        if cars:
            write_excel_workbook(
                monthly_fleet_excel_path(year, month),
                [
                    (
                        "Fleet",
                        [label for _key, label in CAR_EXPORT_COLUMNS],
                        build_sheet_rows(cars, CAR_EXPORT_COLUMNS),
                    )
                ],
            )
        if employees:
            write_excel_workbook(
                monthly_employees_excel_path(year, month),
                [
                    (
                        "Employees",
                        [label for _key, label in EMPLOYEE_EXPORT_COLUMNS],
                        build_sheet_rows(employees, EMPLOYEE_EXPORT_COLUMNS),
                    )
                ],
            )


def ensure_monthly_excel_workbook(year: int, month: int, base_url: str | None = None) -> Path:
    sync_excel_workbook(base_url)
    destination = monthly_excel_path(year, month)
    if destination.exists():
        return destination

    all_submissions = [
        normalized
        for item in read_json(SUBMISSIONS_FILE)
        if isinstance(item, dict)
        for normalized in [normalize_driver_submission(item)]
        if normalized
    ]
    submission_by_slip = {item["slipNo"]: item for item in all_submissions if item.get("slipNo")}
    slips = [
        slip
        for slip in read_active_slips()
        if slip_month_key(slip, submission_by_slip.get(slip.get("slipNo"))) == (year, month)
    ]
    submissions = [
        normalized
        for normalized in all_submissions
        if submission_month_key(normalized) == (year, month)
    ]
    write_excel_workbook(
        destination,
        monthly_workbook_sheets(
            slips=slips,
            submissions=submissions,
            providers=[normalize_provider_record(item) for item in read_json(PROVIDERS_FILE)],
            base_url=base_url,
        ),
    )
    return destination


def sync_excel_workbook(base_url: str | None = None) -> None:
    slips = read_active_slips()
    submissions = [
        normalized
        for item in read_json(SUBMISSIONS_FILE)
        if isinstance(item, dict)
        for normalized in [normalize_driver_submission(item)]
        if normalized
    ]
    cars = read_cars()
    employees = read_json(EMPLOYEES_FILE)
    submission_map = {item["slipNo"]: item for item in submissions}
    providers = [normalize_provider_record(item) for item in read_json(PROVIDERS_FILE)]
    sheets = monthly_workbook_sheets(slips=slips, submissions=submissions, providers=providers, base_url=base_url)
    write_excel_workbook(EXCEL_EXPORT_FILE, sheets)
    write_excel_workbook(
        FLEET_EXCEL_FILE,
        [
            (
                "Fleet",
                [label for _key, label in CAR_EXPORT_COLUMNS],
                build_sheet_rows(cars, CAR_EXPORT_COLUMNS),
            )
        ],
    )
    write_excel_workbook(
        EMPLOYEES_EXCEL_FILE,
        [
            (
                "Employees",
                [label for _key, label in EMPLOYEE_EXPORT_COLUMNS],
                build_sheet_rows(employees, EMPLOYEE_EXPORT_COLUMNS),
            )
        ],
    )
    write_monthly_excel_workbooks(
        cars=cars,
        employees=employees,
        slips=slips,
        submissions=submissions,
        base_url=base_url,
    )


def run_pending_excel_sync() -> None:
    global EXCEL_SYNC_PENDING
    with EXCEL_SYNC_LOCK:
        if not EXCEL_SYNC_PENDING:
            return
        EXCEL_SYNC_PENDING = False
    try:
        sync_excel_workbook()
    except Exception:  # noqa: BLE001 - a report rebuild must not kill the thread
        with EXCEL_SYNC_LOCK:
            EXCEL_SYNC_PENDING = True
        raise


def schedule_excel_sync() -> None:
    """Rebuild the Excel reports shortly after a write, not during it.

    Regenerating every workbook is by far the most expensive part of saving a
    duty slip, and it grows with the number of records. The JSON files are the
    source of truth and are already written durably, so the reports can be
    rebuilt a moment later off the request path. Rapid successive writes
    coalesce into a single rebuild.
    """
    global EXCEL_SYNC_TIMER

    delay = env_int("EXCEL_SYNC_DELAY_SECONDS", 3, minimum=0)
    # Vercel functions freeze after a response, so deferred work never runs.
    if delay <= 0 or running_on_vercel():
        sync_excel_workbook()
        return

    with EXCEL_SYNC_LOCK:
        global EXCEL_SYNC_PENDING
        EXCEL_SYNC_PENDING = True
        if EXCEL_SYNC_TIMER is not None:
            EXCEL_SYNC_TIMER.cancel()
        EXCEL_SYNC_TIMER = Timer(delay, run_pending_excel_sync)
        EXCEL_SYNC_TIMER.daemon = True
        EXCEL_SYNC_TIMER.start()


def flush_excel_sync() -> None:
    """Force any deferred rebuild to finish now, before reading the reports."""
    global EXCEL_SYNC_TIMER
    with EXCEL_SYNC_LOCK:
        if EXCEL_SYNC_TIMER is not None:
            EXCEL_SYNC_TIMER.cancel()
            EXCEL_SYNC_TIMER = None
    run_pending_excel_sync()


def upload_file_matches_month(file_path: Path, year: int, month: int) -> bool:
    relative_parts = file_path.relative_to(UPLOADS_DIR).parts
    month_label = f"{year}-{month:02d}"
    if month_label in relative_parts:
        return True
    return month_label in file_path.name


def build_image_export_archive(
    year: int | None = None,
    month: int | None = None,
    allowed_slip_numbers: set[str] | None = None,
) -> BytesIO:
    archive_buffer = BytesIO()
    with zipfile.ZipFile(archive_buffer, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for file_path in sorted(path for path in UPLOADS_DIR.rglob("*") if path.is_file()):
            if year is not None and month is not None and not upload_file_matches_month(file_path, year, month):
                continue
            if allowed_slip_numbers is not None and not any(slip_no in file_path.parts for slip_no in allowed_slip_numbers):
                continue
            archive.write(file_path, arcname=file_path.relative_to(UPLOADS_DIR).as_posix())
    archive_buffer.seek(0)
    return archive_buffer


def remove_uploaded_file(file_url: str | None) -> None:
    if not file_url:
        return
    uploads_root = UPLOADS_DIR.resolve()
    target = resolve_upload_path(file_url)
    if target is None:
        return

    if shared_mongo_enabled():
        relative_name = target.relative_to(UPLOADS_DIR.resolve()).as_posix()
        bucket = shared_mongo_upload_bucket()
        for stored in bucket.find({"metadata.path": relative_name}):
            bucket.delete(stored._id)
        target.unlink(missing_ok=True)
        return

    if not target.exists() or not target.is_file():
        return

    target.unlink(missing_ok=True)
    schedule_google_drive_backup("uploaded file removed")

    parent = target.parent
    while parent != uploads_root and parent.exists():
        try:
            parent.rmdir()
        except OSError:
            break
        parent = parent.parent


def deleted_slip_archive_dir(slip_no: str) -> Path:
    safe_slip_no = re.sub(r"[^A-Za-z0-9_-]", "_", normalize_slip_number(slip_no) or "unknown")
    return DATA_DIR / "deleted-records" / safe_slip_no


def archive_deleted_slip_files(
    slip: dict[str, Any],
    submission: dict[str, Any] | None,
    *,
    permanent: bool = False,
) -> None:
    """Keep a copy of a removed record and its driver images.

    The copy lives under DATA_DIR, which the Google Drive backup walks in full,
    so a removed duty slip stays retrievable from the backup zip at
    `data/deleted-records/<slip-number>/`. This is why a permanent delete keeps
    this folder rather than erasing it: the slip leaves the live register, but
    the guest details, meter readings, and watermarked photos are still
    recoverable for a later dispute or audit.
    """
    archive_dir = deleted_slip_archive_dir(clean_text(slip.get("slipNo")))
    archive_dir.mkdir(parents=True, exist_ok=True)
    record_file = archive_dir / "record.json"

    # Preserve the original archive time if this slip was archived first.
    existing: dict[str, Any] = {}
    if record_file.exists():
        try:
            existing = read_json_object(record_file)
        except StorageError:
            existing = {}

    record = {
        "slip": slip,
        "submission": submission or {},
        "archivedAt": clean_text(existing.get("archivedAt")) or timestamp_now(),
    }
    if permanent:
        record["permanentlyDeletedAt"] = timestamp_now()
    write_json_object(record_file, record)

    # Copy the photos across before the live originals are removed.
    for image_path in (
        clean_text((submission or {}).get("openingImage")),
        clean_text((submission or {}).get("closingImage")),
    ):
        source = resolve_upload_path(image_path)
        if source and source.exists() and source.is_file():
            destination = archive_dir / source.name
            if not destination.exists():
                shutil.copy2(source, destination)


def deleted_records_root() -> Path:
    return DATA_DIR / "deleted-records"


def read_deleted_slip_records(limit: int = 200) -> list[dict[str, Any]]:
    """Permanently deleted duty slips retained for later reference.

    Reads the retention folder the Google Drive backup also carries. Only
    entries that were permanently deleted are returned; a slip that is merely
    archived is still live and belongs in the archived list instead.
    """
    root = deleted_records_root()
    if not root.exists():
        return []

    records: list[dict[str, Any]] = []
    for record_file in sorted(root.glob("*/record.json")):
        try:
            payload = read_json_object(record_file)
        except StorageError:
            continue
        deleted_at = clean_text(payload.get("permanentlyDeletedAt"))
        if not deleted_at:
            continue

        slip = payload.get("slip") if isinstance(payload.get("slip"), dict) else {}
        submission = payload.get("submission") if isinstance(payload.get("submission"), dict) else {}
        combined = build_combined_record(slip, submission or None)
        folder = record_file.parent.name

        # Point the photos at the retained copies; the live files are gone.
        retained = {"openingImage": "", "closingImage": ""}
        for image in sorted(record_file.parent.iterdir()):
            if not image.is_file() or image.suffix.lower() not in ALLOWED_EXTENSIONS:
                continue
            key = (
                "openingImage"
                if image.name.startswith("opening")
                else "closingImage"
                if image.name.startswith("closing")
                else ""
            )
            if key:
                retained[key] = (
                    f"/api/deleted-records/{quote(folder)}/images/{quote(image.name)}"
                )

        records.append(
            combined
            | retained
            | {
                "archivedAt": clean_text(payload.get("archivedAt")),
                "deletedAt": deleted_at,
            }
        )

    records.sort(key=lambda item: item["deletedAt"], reverse=True)
    return records[:limit]


def resolve_deleted_record_image(slip_no: str, filename: str) -> Path | None:
    """Locate a retained photo, refusing anything outside the retention folder."""
    safe_name = secure_filename(clean_text(filename))
    if not safe_name or Path(safe_name).suffix.lower() not in ALLOWED_EXTENSIONS:
        return None

    root = deleted_records_root().resolve()
    target = (deleted_slip_archive_dir(slip_no) / safe_name).resolve()
    try:
        target.relative_to(root)
    except ValueError:
        return None
    if not target.exists() or not target.is_file():
        return None
    return target


def remove_deleted_slip_archive(slip_no: str) -> None:
    archive_dir = deleted_slip_archive_dir(slip_no).resolve()
    data_root = DATA_DIR.resolve()
    try:
        archive_dir.relative_to(data_root)
    except ValueError:
        return
    if archive_dir.exists():
        shutil.rmtree(archive_dir)


def convert_uploaded_image_to_jpeg(file_storage, destination: Path) -> None:
    try:
        file_storage.stream.seek(0)
    except (AttributeError, OSError):
        pass

    try:
        with Image.open(file_storage.stream) as source_image:
            image = ImageOps.exif_transpose(source_image)
            if image.mode in {"RGBA", "LA"} or (image.mode == "P" and "transparency" in image.info):
                rgba_image = image.convert("RGBA")
                background = Image.new("RGB", rgba_image.size, (255, 255, 255))
                background.paste(rgba_image, mask=rgba_image.getchannel("A"))
                image = background
            else:
                image = image.convert("RGB")
            # optimize=True runs an extra Huffman pass that costs ~34% more CPU
            # on a 1920x1080 dashboard photo. Quality 85 without it produces a
            # file of the same size, so the pass buys nothing here.
            image.save(destination, format="JPEG", quality=JPEG_SAVE_QUALITY)
    except UnidentifiedImageError as exc:
        raise ValueError("Only JPG, PNG, and WEBP images are allowed.") from exc
    finally:
        try:
            file_storage.stream.seek(0)
        except (AttributeError, OSError):
            pass


def save_image(
    file_storage,
    prefix: str,
    slip_no: str,
    captured_at: Any,
    started_at: Any = "",
) -> str:
    if not file_storage or not file_storage.filename:
        raise ValueError("Missing required image upload.")

    file_name = secure_filename(file_storage.filename)
    extension = Path(file_name).suffix.lower()
    if extension and extension not in ALLOWED_EXTENSIONS:
        raise ValueError("Only JPG, PNG, and WEBP images are allowed.")

    # File under the month the duty started so every photo for one duty stays
    # together, even when the closing capture happens months later. For the
    # opening capture there is no earlier date, so the capture time is the start.
    destination = build_image_destination(prefix, slip_no, started_at or captured_at, ".jpeg")
    convert_uploaded_image_to_jpeg(file_storage, destination)
    if not destination.exists() or destination.stat().st_size <= 0:
        raise ValueError("Image upload could not be saved. Please capture and upload again.")
    relative_name = destination.relative_to(UPLOADS_DIR).as_posix()
    if shared_mongo_enabled():
        with destination.open("rb") as image_file:
            shared_mongo_upload_bucket().upload_from_stream(
                relative_name, image_file, metadata={"path": relative_name, "contentType": "image/jpeg"}
            )
        destination.unlink(missing_ok=True)
    return f"/uploads/{relative_name}"


def build_dashboard_rows(
    slip_query: str = "",
    duty_date: str = "",
) -> list[dict[str, Any]]:
    slips = read_active_slips()
    submissions = read_json(SUBMISSIONS_FILE)
    submission_map = {item["slipNo"]: item for item in submissions}
    rows: list[dict[str, Any]] = []

    for slip in slips:
        submission = slip.get("driverSubmission") or submission_map.get(slip["slipNo"])
        row = build_combined_record(slip, submission)
        rows.append(row)

    if slip_query:
        # Staff search by whatever they remember: slip number, guest name,
        # guest mobile, car number, or driver name.
        needle = slip_query.lower()
        searchable = ("slipNo", "guestName", "guestMobile", "carNumber", "driverName", "driverPhoneNumber")
        rows = [
            row
            for row in rows
            if any(needle in clean_text(row.get(field)).lower() for field in searchable)
        ]

    if duty_date:
        rows = [row for row in rows if row["dutyDate"] == duty_date]

    rows.sort(key=lambda item: item["createdAt"], reverse=True)
    return rows


def build_combined_record(
    slip: dict[str, Any],
    submission: dict[str, Any] | None = None,
) -> dict[str, Any]:
    normalized_submission = normalize_driver_submission(submission)
    car_number = car_number_from_record(slip) or car_number_from_record(submission)
    driver_name = driver_name_from_record(slip) or driver_name_from_record(submission)
    driver_phone = driver_phone_from_record(slip) or driver_phone_from_record(submission)
    submission_status = (
        normalized_submission.get("submissionStatus", "pending")
        if normalized_submission
        else "pending"
    )
    status_label = {
        "completed": "Submitted",
        "opening_saved": "Opening Saved",
    }.get(submission_status, "Pending")
    map_latitude = (
        normalized_submission.get("closingLatitude")
        or normalized_submission.get("openingLatitude")
        or normalized_submission.get("latitude")
        if normalized_submission
        else ""
    )
    map_longitude = (
        normalized_submission.get("closingLongitude")
        or normalized_submission.get("openingLongitude")
        or normalized_submission.get("longitude")
        if normalized_submission
        else ""
    )
    return {
        "slipNo": slip["slipNo"],
        "carNumber": car_number,
        "providerId": clean_text(slip.get("providerId")),
        "providerName": clean_text(slip.get("providerName")),
        "driverName": driver_name,
        "driverPhoneNumber": driver_phone,
        "guestName": slip["guestName"],
        "guestMobile": slip["guestMobile"],
        "driverNumber": driver_phone,
        "driverAccessToken": clean_text(slip.get("driverAccessToken")),
        "createdBy": clean_text(slip.get("createdBy")),
        "createdByRole": clean_text(slip.get("createdByRole")),
        "dutyDate": slip["dutyDate"],
        "startTime": slip["startTime"],
        "reportingPlace": slip["reportingPlace"],
        "createdAt": slip.get("createdAt", ""),
        "status": status_label,
        "submissionStatus": submission_status,
        "startMeter": normalized_submission.get("startMeter", "") if normalized_submission else "",
        "closeMeter": normalized_submission.get("closeMeter", "") if normalized_submission else "",
        "closeDate": normalized_submission.get("closeDate", "") if normalized_submission else "",
        "closeTime": normalized_submission.get("closeTime", "") if normalized_submission else "",
        "timestamp": normalized_submission.get("timestamp", "") if normalized_submission else "",
        "openingSavedAt": normalized_submission.get("openingSavedAt", "") if normalized_submission else "",
        "updatedAt": normalized_submission.get("updatedAt", "") if normalized_submission else "",
        "submittedAt": normalized_submission.get("submittedAt", "") if normalized_submission else "",
        "address": normalized_submission.get("address", "") if normalized_submission else "",
        "city": normalized_submission.get("city", "") if normalized_submission else "",
        "latitude": normalized_submission.get("latitude", "") if normalized_submission else "",
        "longitude": normalized_submission.get("longitude", "") if normalized_submission else "",
        "openingLatitude": normalized_submission.get("openingLatitude", "") if normalized_submission else "",
        "openingLongitude": normalized_submission.get("openingLongitude", "") if normalized_submission else "",
        "openingAddress": normalized_submission.get("openingAddress", "") if normalized_submission else "",
        "openingCity": normalized_submission.get("openingCity", "") if normalized_submission else "",
        "closingLatitude": normalized_submission.get("closingLatitude", "") if normalized_submission else "",
        "closingLongitude": normalized_submission.get("closingLongitude", "") if normalized_submission else "",
        "closingAddress": normalized_submission.get("closingAddress", "") if normalized_submission else "",
        "closingCity": normalized_submission.get("closingCity", "") if normalized_submission else "",
        "openingImage": normalized_submission.get("openingImage", "") if normalized_submission else "",
        "closingImage": normalized_submission.get("closingImage", "") if normalized_submission else "",
        "mapLink": (
            f"https://www.google.com/maps?q={map_latitude},{map_longitude}"
            if map_latitude and map_longitude
            else ""
        ),
    }


def slip_number_value(slip_no: Any) -> int:
    match = re.search(r"(\d+)$", clean_text(slip_no))
    return int(match.group(1)) if match else 0


def highest_issued_slip_number() -> int:
    """The largest duty slip number ever issued, including deleted ones."""
    if not SLIP_COUNTER_FILE.exists():
        return 0
    try:
        return int(read_json_object(SLIP_COUNTER_FILE).get("highestIssued") or 0)
    except (StorageError, TypeError, ValueError):
        return 0


def remember_issued_slip_number(slip_no: str) -> None:
    """Record a number as used so it is never handed out twice.

    A duty slip number can appear on a printed slip or an invoice, so deleting
    a slip must not free its number for the next booking.
    """
    issued = slip_number_value(slip_no)
    if issued <= 0:
        return
    with data_lock():
        if issued > highest_issued_slip_number():
            write_json_object(SLIP_COUNTER_FILE, {"highestIssued": issued})


def generate_next_slip_number(slips: list[dict[str, Any]] | None = None) -> str:
    if MYSQL_STORAGE:
        try:
            return MYSQL_STORAGE.preview_next_slip_number()
        except DatabaseStorageError as exc:
            raise StorageError("Unable to preview the next duty slip number from MySQL.") from exc
    records = slips if slips is not None else read_json(SLIPS_FILE)
    highest_number = highest_issued_slip_number()

    for item in records:
        highest_number = max(highest_number, slip_number_value(item.get("slipNo")))

    return f"TIC-{highest_number + 1:04d}"


def warn_if_storage_is_inside_release(app: Flask) -> None:
    """Warn when a deployment keeps live data inside the code folder.

    Redeploying replaces the release directory, so duty slips, Excel ledgers,
    and driver images stored there are erased. The defaults point inside the
    project on purpose for local development, so this only fires when the app
    looks deployed (a secure session cookie means it is serving over HTTPS).
    """
    if not app.config.get("SESSION_COOKIE_SECURE"):
        return

    release_root = BASE_DIR.parent
    for label, storage_dir in (("TIC_DATA_DIR", DATA_DIR), ("TIC_UPLOADS_DIR", UPLOADS_DIR)):
        if storage_dir.is_relative_to(release_root):
            app.logger.warning(
                "%s (%s) is inside the application folder. A redeploy will erase live "
                "duty slips and images. Point it at persistent storage outside the "
                "release directory.",
                label,
                storage_dir,
            )


def create_app() -> Flask:
    initialize_database_storage()
    ensure_storage()
    app = Flask(__name__)
    # X-Forwarded-For is written by the client, so it is only believed when a
    # reverse proxy we control (nginx) sits in front and overwrites it. Without
    # this, anyone could dodge the login lockout by sending a new fake IP per try.
    trusted_proxy_hops = env_int("TRUSTED_PROXY_HOPS", 0, minimum=0)
    if trusted_proxy_hops:
        app.wsgi_app = ProxyFix(
            app.wsgi_app,
            x_for=trusted_proxy_hops,
            x_proto=trusted_proxy_hops,
            x_host=trusted_proxy_hops,
            x_prefix=trusted_proxy_hops,
        )
    restore_google_drive_backup_if_needed(app.logger)
    restore_json_cache_from_monthly_excels()
    runtime_secrets = ensure_runtime_secrets(app.logger)
    app.secret_key = runtime_secrets["secretKey"]
    app.config["MAX_CONTENT_LENGTH"] = 20 * 1024 * 1024
    app.config["SESSION_COOKIE_HTTPONLY"] = True
    # Lax is the app's primary cross-site request protection now that the
    # separate CSRF token is gone. Do not relax it.
    app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
    # Staff are non-technical and work in long shifts; a browser-session cookie
    # signed them out for no visible reason. Sessions persist unless they log out.
    app.permanent_session_lifetime = timedelta(
        days=env_int("SESSION_LIFETIME_DAYS", 30, minimum=1)
    )
    app.config["SESSION_COOKIE_SECURE"] = env_flag(
        "SESSION_COOKIE_SECURE",
        normalize_excel_base_url().startswith("https://"),
    )
    warn_if_storage_is_inside_release(app)
    app.config["ADMIN_USERNAME"] = runtime_secrets["adminUsername"]
    app.config["ADMIN_PASSWORD_HASH"] = runtime_secrets["adminPasswordHash"]
    read_employees()
    ensure_slip_tokens()
    sync_excel_workbook()
    login_attempts_lock = RLock()
    login_attempts: dict[str, dict[str, Any]] = {}
    driver_lookup_lock = RLock()
    driver_lookup_attempts: dict[str, list[datetime]] = {}
    geocode_cache_lock = RLock()
    geocode_cache: dict[tuple[float, float], tuple[datetime, dict[str, str]]] = {}
    last_nominatim_request_at: datetime | None = None
    login_max_attempts = env_int("LOGIN_MAX_ATTEMPTS", 5, minimum=1)
    login_attempt_window_seconds = env_int("LOGIN_ATTEMPT_WINDOW_SECONDS", 300, minimum=1)
    login_lockout_seconds = env_int("LOGIN_LOCKOUT_SECONDS", 900, minimum=1)
    driver_recovery_grant_ttl_seconds = env_int(
        "DRIVER_RECOVERY_GRANT_TTL_SECONDS",
        90 * 24 * 60 * 60,
        minimum=60,
    )

    def driver_link_needs_recovery_grant() -> bool:
        """Whether the driver link must carry a copy of the duty slip.

        Defaults ON, because a broken driver link is far worse than an ugly
        one. Any host without a persistent disk -- Vercel, Render's free plan,
        any plain container -- loses the slip on restart, and then the link can
        only work if it carries the slip with it.

        Turn this OFF once storage is genuinely durable (a mounted disk or a
        real server). The link then shrinks from ~648 to ~108 characters and
        stops exposing the guest's name and mobile to anyone it is forwarded
        to. TIC_DATA_DIR must point at that persistent storage.
        """
        return env_flag("DRIVER_RECOVERY_GRANT_ENABLED", True)

    def make_driver_recovery_grant(slip: dict[str, Any]) -> str:
        """Create a signed, short-lived fallback for Vercel's ephemeral filesystem."""
        grant_slip = {
            "slipNo": clean_text(slip.get("slipNo")),
            "carNumber": car_number_from_record(slip),
            "driverName": driver_name_from_record(slip),
            "driverPhoneNumber": driver_phone_from_record(slip),
            "guestName": clean_text(slip.get("guestName")),
            "guestMobile": clean_text(slip.get("guestMobile")),
            "dutyDate": clean_text(slip.get("dutyDate")),
            "startTime": clean_text(slip.get("startTime")),
            "reportingPlace": clean_text(slip.get("reportingPlace")),
            "driverAccessToken": driver_token_from_record(slip),
            "createdAt": clean_text(slip.get("createdAt")) or timestamp_now(),
        }
        payload = {
            "v": 1,
            "exp": int(utc_now().timestamp()) + driver_recovery_grant_ttl_seconds,
            "slip": grant_slip,
        }
        encoded = base64.urlsafe_b64encode(
            json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
        ).decode("ascii").rstrip("=")
        signature = hmac.new(
            app.secret_key.encode("utf-8"),
            encoded.encode("ascii"),
            hashlib.sha256,
        ).hexdigest()
        return f"{encoded}.{signature}"

    def slip_from_driver_recovery_grant(
        slip_no: str,
        grant: Any,
        provided_token: Any,
    ) -> dict[str, Any] | None:
        """Validate a driver-link fallback without trusting URL data by itself."""
        raw_grant = clean_text(grant)
        normalized = normalize_slip_number(slip_no)
        provided = clean_text(provided_token)
        if not normalized or not provided or not raw_grant or raw_grant.count(".") != 1:
            return None

        encoded, signature = raw_grant.split(".", 1)
        try:
            encoded_bytes = encoded.encode("ascii")
        except UnicodeEncodeError:
            # A grant is always base64url + hex; anything else cannot verify.
            return None
        expected_signature = hmac.new(
            app.secret_key.encode("utf-8"),
            encoded_bytes,
            hashlib.sha256,
        ).hexdigest()
        if not tokens_match(expected_signature, signature):
            return None

        try:
            decoded = base64.urlsafe_b64decode(encoded + "=" * (-len(encoded) % 4))
            payload = json.loads(decoded.decode("utf-8"))
            grant_slip = payload.get("slip") if isinstance(payload, dict) else None
            expires_at = int(payload.get("exp", 0)) if isinstance(payload, dict) else 0
        except (ValueError, TypeError, UnicodeDecodeError, json.JSONDecodeError):
            return None

        if not isinstance(grant_slip, dict) or expires_at < int(utc_now().timestamp()):
            return None

        recovered = {
            "slipNo": normalize_slip_number(grant_slip.get("slipNo")),
            "carNumber": normalize_car_number(grant_slip.get("carNumber")),
            "driverName": clean_text(grant_slip.get("driverName")),
            "driverPhoneNumber": normalize_phone(grant_slip.get("driverPhoneNumber")),
            "guestName": clean_text(grant_slip.get("guestName")),
            "guestMobile": normalize_phone(grant_slip.get("guestMobile")),
            "dutyDate": clean_text(grant_slip.get("dutyDate")),
            "startTime": clean_text(grant_slip.get("startTime")),
            "reportingPlace": clean_text(grant_slip.get("reportingPlace")),
            "driverAccessToken": clean_text(grant_slip.get("driverAccessToken")),
            "driverSubmission": None,
            "createdAt": clean_text(grant_slip.get("createdAt")) or timestamp_now(),
            "createdBy": "driver-link-recovery",
            "createdByRole": "recovery",
        }
        required = (
            recovered["slipNo"],
            recovered["carNumber"],
            recovered["driverName"],
            recovered["driverPhoneNumber"],
            recovered["guestName"],
            recovered["guestMobile"],
            recovered["dutyDate"],
            recovered["startTime"],
            recovered["reportingPlace"],
            recovered["driverAccessToken"],
        )
        if (
            payload.get("v") != 1
            or recovered["slipNo"] != normalized
            or not all(required)
            or not tokens_match(recovered["driverAccessToken"], provided)
        ):
            return None
        return recovered

    def restore_slip_from_driver_grant(
        slip_no: str,
        grant: Any,
        provided_token: Any,
    ) -> dict[str, Any] | None:
        # MySQL is authoritative when configured; this fallback exists for Vercel JSON storage.
        if MYSQL_STORAGE:
            return None
        recovered = slip_from_driver_recovery_grant(slip_no, grant, provided_token)
        if not recovered:
            return None

        slips = read_json(SLIPS_FILE)
        existing = next((item for item in slips if item.get("slipNo") == recovered["slipNo"]), None)
        if existing:
            return existing

        slips.append(recovered)
        write_json(SLIPS_FILE, slips)
        app.logger.warning("Recovered missing duty slip %s from its signed driver link.", recovered["slipNo"])
        return recovered

    @app.after_request
    def prevent_stale_dynamic_responses(response):
        portal_embed = request.args.get("portalEmbed") == "1"
        frame_ancestors = "'self'" if portal_embed else "'none'"
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers["X-Frame-Options"] = "SAMEORIGIN" if portal_embed else "DENY"
        response.headers.setdefault("Referrer-Policy", "no-referrer" if request.path.startswith("/d/") else "same-origin")
        response.headers.setdefault("Permissions-Policy", "camera=(self), geolocation=(self), microphone=()")
        # Every script and stylesheet is same-origin and external to the HTML,
        # so no 'unsafe-inline' is needed. blob: covers the driver page's camera
        # capture preview (canvas.toBlob + URL.createObjectURL).
        response.headers.setdefault(
            "Content-Security-Policy",
            "default-src 'self'; "
            "script-src 'self'; "
            "style-src 'self' https://fonts.googleapis.com; "
            "font-src 'self' https://fonts.gstatic.com; "
            "img-src 'self' blob:; "
            "media-src 'self' blob:; "
            "connect-src 'self'; "
            f"frame-ancestors {frame_ancestors}; "
            "base-uri 'self'; "
            "form-action 'self'",
        )
        if request.path.startswith(("/api/", "/uploads/")):
            response.headers["Cache-Control"] = "no-store, max-age=0"
            response.headers["Pragma"] = "no-cache"
            response.headers["Expires"] = "0"
        if request.path.startswith("/d/"):
            response.headers["Cache-Control"] = "no-store, max-age=0"
            response.headers["Referrer-Policy"] = "no-referrer"
        # The self-hosted TIC site mounts this Flask app at /duty-slip/ and
        # strips that prefix before proxying to Flask. Restore it for browser
        # links and assets while keeping direct standalone hosting at / intact.
        prefix = application_script_root()
        if prefix and response.mimetype == "text/html" and not 300 <= response.status_code < 400:
            # send_from_directory marks responses as direct-passthrough. The
            # HTML path rewrite below needs a buffered response, otherwise
            # get_data() raises and the login page becomes a 500.
            response.direct_passthrough = False
            html = response.get_data(as_text=True)
            has_base_tag = re.search(r"<base\b", html, flags=re.IGNORECASE) is not None
            html = re.sub(
                r'(?P<attr>\b(?:href|src|action)\s*=\s*)(?P<quote>["\'])/(?P<path>[^/])',
                lambda match: f'{match.group("attr")}{match.group("quote")}{prefix}/{match.group("path")}',
                html,
            )
            if not has_base_tag:
                html = re.sub(
                    r"<head(\s*[^>]*)>",
                    lambda match: f'<head{match.group(1)}><base href="{prefix}/">',
                    html,
                    count=1,
                    flags=re.IGNORECASE,
                )
            response.set_data(html)
        if (
            MYSQL_STORAGE
            and request.path.startswith("/api/")
            and request.method in {"POST", "PUT", "PATCH", "DELETE"}
            and response.status_code < 400
            and request.path not in {"/api/login", "/api/logout"}
        ):
            try:
                ip_address = clean_text(request.remote_addr)
                MYSQL_STORAGE.log_audit(
                    actor_username=clean_text(session.get("display_name") or session.get("admin_username")),
                    actor_role=current_session_role() or "driver",
                    action_name=request.method.lower(),
                    resource_type=request.path.split("/")[2] if len(request.path.split("/")) > 2 else "api",
                    resource_id=clean_text(request.view_args.get("slip_no")) if request.view_args else "",
                    ip_address=ip_address,
                    details={"path": request.path, "status": response.status_code},
                )
            except Exception as exc:
                app.logger.warning("Audit-log write failed: %s", exc)
        return response

    # Cross-site request forgery is blocked by the Lax session cookie below
    # (see SESSION_COOKIE_SAMESITE), which stops other sites from driving these
    # endpoints. A separate CSRF token was removed on purpose: this app is used
    # by non-technical staff, and an expired token surfaced as a confusing
    # "sign in again" error during ordinary work.
    def login_redirect_response():
        query = {"next": current_request_path()}
        if request.args.get("portalEmbed") == "1":
            query["portalEmbed"] = "1"
        return redirect(f"{application_script_root()}/login?{urlencode(query)}")

    def current_session_role() -> str:
        role = clean_text(session.get("role")).lower()
        if role:
            return role
        return "admin" if session.get("is_admin") else ""

    def current_staff_username() -> str:
        return normalize_login_username(session.get("employee_username") or session.get("admin_username"))

    def can_access_slip(slip: dict[str, Any] | None) -> bool:
        if current_session_role() == "admin":
            return True
        if current_session_role() != "employee" or not slip:
            return False
        return compare_digest(
            normalize_login_username(slip.get("createdBy")),
            current_staff_username(),
        )

    def can_access_upload(filename: str) -> bool:
        # Duty-slip images are shared operational records: owners and signed-in
        # employees must both see a driver's newly locked upload immediately.
        return current_session_role() in {"admin", "employee"}

    def record_audit(action_name: str, resource_type: str, resource_id: str = "", **details: Any) -> None:
        try:
            actor = clean_text(session.get("display_name") or session.get("admin_username"))
            ip_address = clean_text(request.remote_addr)
            if MYSQL_STORAGE:
                MYSQL_STORAGE.log_audit(
                    actor_username=actor,
                    actor_role=current_session_role(),
                    action_name=action_name,
                    resource_type=resource_type,
                    resource_id=resource_id,
                    ip_address=ip_address,
                    details=details,
                )
                return

            entry = {
                "createdAt": timestamp_now(),
                "actorUsername": actor,
                "actorRole": current_session_role(),
                "action": action_name,
                "resourceType": resource_type,
                "resourceId": resource_id,
                "ipAddress": ip_address,
                "details": details,
            }
            with data_lock():
                logs = read_json(AUDIT_LOG_FILE) if AUDIT_LOG_FILE.exists() else []
                logs.append(entry)
                # Trim so the file cannot grow without bound.
                write_json(AUDIT_LOG_FILE, logs[-AUDIT_LOG_MAX_ENTRIES:], sync_excel=False)
        except Exception as exc:
            # An audit failure must never break the action being audited.
            app.logger.warning("Audit-log write failed: %s", exc)

    def role_home_path(role: str) -> str:
        return f"{application_script_root()}/"

    def post_login_redirect_path(role: str, next_path: str) -> str:
        if role != "admin" and (
            next_path.startswith("/admin")
            or next_path.startswith("/employees")
        ):
            return role_home_path(role)
        if next_path in {"/", "/user.html"} or next_path.startswith("/login"):
            return role_home_path(role)
        prefix = application_script_root()
        if prefix and not next_path.startswith(f"{prefix}/") and next_path != prefix:
            return f"{prefix}{next_path}"
        return next_path

    def find_employee_account(username: str, password: str) -> dict[str, str] | None:
        normalized_username = normalize_login_username(username)

        for account in read_employees():
            if (
                normalize_login_username(account.get("username")) == normalized_username
                and password_matches(
                    password,
                    account.get("passwordHash"),
                    normalizer=normalize_employee_password,
                )
            ):
                return account
        return None

    def login_attempt_key(username: str) -> str:
        # remote_addr is the real peer, or the proxy-reported client when
        # TRUSTED_PROXY_HOPS is set -- never a header the client chose.
        client_ip = clean_text(request.remote_addr)
        return f"{client_ip or 'unknown'}|{normalize_login_username(username) or '<blank>'}"

    def active_lockout_seconds(username: str) -> int:
        key = login_attempt_key(username)
        now = utc_now()
        with login_attempts_lock:
            entry = login_attempts.get(key)
            if not entry:
                return 0

            attempts = [
                attempt
                for attempt in entry.get("attempts", [])
                if now - attempt <= timedelta(seconds=login_attempt_window_seconds)
            ]
            locked_until = entry.get("locked_until")
            if locked_until and locked_until <= now:
                locked_until = None

            if not attempts and not locked_until:
                login_attempts.pop(key, None)
                return 0

            entry["attempts"] = attempts
            entry["locked_until"] = locked_until
            if not locked_until:
                return 0
            return max(1, int((locked_until - now).total_seconds()))

    def register_failed_login(username: str) -> int:
        key = login_attempt_key(username)
        now = utc_now()
        with login_attempts_lock:
            entry = login_attempts.setdefault(key, {"attempts": [], "locked_until": None})
            attempts = [
                attempt
                for attempt in entry.get("attempts", [])
                if now - attempt <= timedelta(seconds=login_attempt_window_seconds)
            ]
            attempts.append(now)
            locked_until = entry.get("locked_until")
            if len(attempts) >= login_max_attempts:
                locked_until = now + timedelta(seconds=login_lockout_seconds)
                attempts = []

            entry["attempts"] = attempts
            entry["locked_until"] = locked_until
            if not locked_until:
                return 0
            return max(1, int((locked_until - now).total_seconds()))

    def clear_failed_logins(username: str) -> None:
        with login_attempts_lock:
            login_attempts.pop(login_attempt_key(username), None)

    def find_slip_or_restore(
        slip_no: str,
        driver_grant: Any = "",
        driver_token: Any = "",
    ) -> dict[str, Any] | None:
        normalized = normalize_slip_number(slip_no)
        if not normalized:
            return None

        slips = read_json(SLIPS_FILE)
        slip = next((item for item in slips if item["slipNo"] == normalized), None)
        if slip:
            return slip

        # Only Vercel loses its files between requests. On a real server a
        # missing slip is just a wrong link, and a forced restore here would let
        # any unauthenticated visitor roll live data back to the last backup.
        if running_on_vercel() and google_drive_backup_enabled():
            try:
                restore_google_drive_backup(force=True)
            except Exception as exc:
                app.logger.warning("Could not restore Google Drive backup while looking for %s: %s", normalized, exc)

        slips = read_json(SLIPS_FILE)
        slip = next((item for item in slips if item["slipNo"] == normalized), None)
        if slip:
            return slip
        return restore_slip_from_driver_grant(normalized, driver_grant, driver_token)

    def allow_driver_link_lookup() -> bool:
        """Bound unauthenticated token checks by the verified client address."""
        key = clean_text(request.remote_addr) or "unknown"
        now = utc_now()
        cutoff = now - timedelta(minutes=1)
        with driver_lookup_lock:
            attempts = [at for at in driver_lookup_attempts.get(key, []) if at > cutoff]
            if len(attempts) >= 40:
                driver_lookup_attempts[key] = attempts
                return False
            attempts.append(now)
            driver_lookup_attempts[key] = attempts
            if len(driver_lookup_attempts) > 5000:
                for client_ip in list(driver_lookup_attempts)[:1000]:
                    if not driver_lookup_attempts[client_ip] or driver_lookup_attempts[client_ip][-1] <= cutoff:
                        driver_lookup_attempts.pop(client_ip, None)
            return True

    def roles_required(*allowed_roles: str):
        login_error = "Admin login required." if allowed_roles == ("admin",) else "Login required."

        def decorator(view_func):
            @wraps(view_func)
            def wrapped(*args, **kwargs):
                role = current_session_role()
                if role in allowed_roles:
                    return view_func(*args, **kwargs)

                if role:
                    if request.path.startswith("/api/"):
                        return jsonify({"error": "You do not have permission to access this resource."}), 403
                    return redirect(role_home_path(role))

                if request.path.startswith("/api/"):
                    return jsonify(
                        {
                            "error": login_error,
                            "loginUrl": f"{application_script_root()}/login?{urlencode({'next': current_request_path()})}",
                        }
                    ), 401
                return login_redirect_response()

            return wrapped

        return decorator

    def admin_required(view_func):
        return roles_required("admin")(view_func)

    def owner_required(view_func):
        return roles_required("admin")(view_func)

    def staff_required(view_func):
        return roles_required("admin", "employee")(view_func)

    @app.get("/login")
    def login_page():
        role = current_session_role()
        if role in {"admin", "employee"}:
            return redirect(role_home_path(role))
        return send_from_directory(PUBLIC_DIR, "login.html")

    @app.get("/login.html")
    def login_page_alias():
        embed_query = "?portalEmbed=1" if request.args.get("portalEmbed") == "1" else ""
        return redirect(f"{application_script_root()}/login{embed_query}")

    @app.get("/")
    @staff_required
    def home():
        return send_from_directory(PUBLIC_DIR, "index.html")

    @app.get("/user.html")
    @staff_required
    def user_page():
        return redirect(role_home_path(current_session_role()))

    @app.get("/admin.html")
    @admin_required
    def admin_page():
        return send_from_directory(PUBLIC_DIR, "admin.html")

    @app.get("/providers.html")
    @admin_required
    def providers_page():
        return send_from_directory(PUBLIC_DIR, "providers.html")

    @app.get("/employees.html")
    @admin_required
    def employees_page():
        return send_from_directory(PUBLIC_DIR, "employees.html")

    @app.get("/driver.html")
    def driver_page():
        slip_no = normalize_slip_number(request.args.get("slip"))
        slip = find_slip_or_restore(slip_no, request.args.get("grant"), request.args.get("token"))
        if not driver_access_allowed(slip, request.args.get("token")):
            return "Driver link is invalid or expired.", 403
        return send_from_directory(PUBLIC_DIR, "driver.html")

    @app.get("/d/<driver_token>")
    def short_driver_page(driver_token: str):
        if not find_slip_by_driver_token(driver_token):
            return "Driver link is invalid or expired.", 403
        response = send_from_directory(PUBLIC_DIR, "driver.html")
        response.headers["Cache-Control"] = "no-store, max-age=0"
        response.headers["Referrer-Policy"] = "no-referrer"
        return response

    @app.get("/css/<path:filename>")
    def css_assets(filename: str):
        return send_from_directory(PUBLIC_DIR / "css", filename)

    @app.get("/js/<path:filename>")
    def js_assets(filename: str):
        return send_from_directory(PUBLIC_DIR / "js", filename)

    @app.get("/assets/<path:filename>")
    def public_assets(filename: str):
        return send_from_directory(PUBLIC_DIR / "assets", filename)

    @app.get("/uploads/<path:filename>")
    @staff_required
    def uploaded_file(filename: str):
        if not can_access_upload(filename):
            return "You do not have permission to view this image.", 403
        if shared_mongo_enabled():
            bucket = shared_mongo_upload_bucket()
            stored = next(iter(bucket.find({"metadata.path": filename}).sort("uploadDate", -1).limit(1)), None)
            if stored is None:
                return "File not found.", 404
            download = bucket.open_download_stream(stored._id)
            return send_file(BytesIO(download.read()), mimetype="image/jpeg", download_name=Path(filename).name)
        target = resolve_upload_path(filename)
        if target is None:
            return "File not found.", 404
        # Same reasoning as find_slip_or_restore: a forced restore overwrites
        # newer records, so it is only worth it where storage is ephemeral.
        if not target.exists() and running_on_vercel() and google_drive_backup_enabled():
            try:
                app.logger.info("Upload missing locally, restoring backup before serving: %s", filename)
                restore_google_drive_backup(force=True)
            except Exception as exc:
                app.logger.warning("Could not restore missing upload %s: %s", filename, exc)
        if not target.exists():
            return "File not found.", 404
        return send_from_directory(UPLOADS_DIR, filename)

    @app.get("/api/health")
    def health():
        return jsonify({"ok": True, "timestamp": timestamp_now()})

    @app.get("/api/backups/google-drive")
    @admin_required
    def google_drive_backup_status():
        with BACKUP_LOCK:
            status = dict(LAST_BACKUP_STATUS)
        status["enabled"] = google_drive_backup_enabled()
        status["configured"] = google_drive_backup_enabled()
        return jsonify(status)

    @app.post("/api/backups/google-drive")
    @admin_required
    def trigger_google_drive_backup():
        if not google_drive_backup_enabled():
            return jsonify(
                {
                    "enabled": False,
                    "ok": False,
                    "error": "Google Drive backup is not configured.",
                }
            ), 400
        schedule_google_drive_backup("manual admin request")
        with BACKUP_LOCK:
            return jsonify(dict(LAST_BACKUP_STATUS)), 202

    @app.post("/api/backups/google-drive/restore")
    @admin_required
    def trigger_google_drive_restore():
        if not google_drive_backup_enabled():
            return jsonify(
                {
                    "enabled": False,
                    "ok": False,
                    "error": "Google Drive backup is not configured.",
                }
            ), 400
        force = env_flag("GOOGLE_DRIVE_ALLOW_MANUAL_RESTORE_OVERWRITE")
        status = restore_google_drive_backup(force=force)
        return jsonify(status), 200 if status.get("ok") else 404

    @app.get("/api/session")
    def session_info():
        role = current_session_role()
        display_name = clean_text(session.get("display_name") or session.get("admin_username"))
        return jsonify(
            {
                "ok": True,
                "authenticated": bool(role),
                "username": display_name,
                "displayName": display_name,
                "role": role,
                "isAdmin": role == "admin",
            }
        )

    @app.post("/api/login")
    def login():
        payload = request.get_json(silent=True) or {}
        username = clean_text(payload.get("username"))
        password = clean_text(payload.get("password"))
        next_path = safe_next_path(payload.get("next"))
        normalized_username = normalize_login_username(username)
        lockout_seconds_remaining = active_lockout_seconds(username)

        session.clear()
        if lockout_seconds_remaining:
            return jsonify(
                {
                    "error": (
                        "Too many login attempts. "
                        f"Try again in {lockout_seconds_remaining} seconds."
                    )
                }
            ), 429

        if (
            normalized_username == normalize_login_username(app.config["ADMIN_USERNAME"])
            and password_matches(password, app.config["ADMIN_PASSWORD_HASH"])
        ):
            clear_failed_logins(username)
            session.permanent = True
            session["role"] = "admin"
            session["is_admin"] = True
            session["admin_username"] = app.config["ADMIN_USERNAME"]
            session["display_name"] = app.config["ADMIN_USERNAME"]
            return jsonify(
                {
                    "ok": True,
                    "role": "admin",
                    "redirectTo": post_login_redirect_path("admin", next_path),
                }
            )

        employee = find_employee_account(username, password)
        if not employee:
            session.clear()
            lockout_seconds_remaining = register_failed_login(username)
            if lockout_seconds_remaining:
                return jsonify(
                    {
                        "error": (
                            "Too many login attempts. "
                            f"Try again in {lockout_seconds_remaining} seconds."
                        )
                    }
                ), 429
            return jsonify({"error": "Invalid username or password."}), 401

        clear_failed_logins(username)
        session.permanent = True
        display_name = clean_text(employee.get("displayName") or employee.get("username"))
        session["role"] = "employee"
        session["is_admin"] = False
        session["employee_username"] = clean_text(employee.get("username"))
        session["display_name"] = display_name
        return jsonify(
            {
                "ok": True,
                "role": "employee",
                "redirectTo": post_login_redirect_path("employee", next_path),
            }
        )

    @app.post("/api/logout")
    def logout():
        session.clear()
        return jsonify({"ok": True})

    @app.get("/api/employees")
    @admin_required
    def list_employees():
        employees = [serialize_employee(item) for item in read_employees()]
        return jsonify({"ok": True, "employees": employees})

    @app.post("/api/employees")
    @admin_required
    def create_employee():
        employee, normalized_password = build_employee_record(request.get_json(silent=True) or {})
        missing_fields = []
        if not employee["username"]:
            missing_fields.append("username")
        if not normalized_password:
            missing_fields.append("password")
        if missing_fields:
            return jsonify({"error": "Please fill all required User fields.", "fields": missing_fields}), 400

        with data_lock():
            employees = read_employees()
            now = timestamp_now()
            employee["createdAt"] = now
            employee["updatedAt"] = now
            employees.append(employee)
            employees.sort(key=lambda item: normalize_login_username(item["displayName"] or item["username"]))
            write_json(
                EMPLOYEES_FILE,
                [employee_storage_record(item) for item in employees],
                sync_excel=False,
            )
            schedule_excel_sync()

        return jsonify(
            {
                "ok": True,
                "employee": serialize_employee(employee),
                "employees": [serialize_employee(item) for item in employees],
            }
        ), 201

    @app.put("/api/employees/<path:employee_id>")
    @admin_required
    def update_employee(employee_id: str):
        employee_key = clean_text(employee_id)
        fallback_username = normalize_login_username(employee_id)
        payload = request.get_json(silent=True) or {}

        with data_lock():
            employees = read_employees()
            existing = next(
                (
                    item
                    for item in employees
                    if clean_text(item.get("id")) == employee_key
                    or normalize_login_username(item["username"]) == fallback_username
                ),
                None,
            )
            if not existing:
                return jsonify({"error": "User record not found."}), 404

            updated_employee, _normalized_password = build_employee_record(payload, existing=existing)
            if not updated_employee["username"]:
                return jsonify(
                    {"error": "Please fill all required User fields.", "fields": ["username"]},
                ), 400
            if not updated_employee["passwordHash"]:
                return jsonify(
                    {"error": "Please set a password for this User account.", "fields": ["password"]},
                ), 400

            updated_employee["createdAt"] = existing.get("createdAt", "")
            updated_employee["updatedAt"] = timestamp_now()
            next_employees = [
                updated_employee if clean_text(item.get("id")) == clean_text(existing.get("id")) else item
                for item in employees
            ]
            next_employees.sort(key=lambda item: normalize_login_username(item["displayName"] or item["username"]))
            write_json(
                EMPLOYEES_FILE,
                [employee_storage_record(item) for item in next_employees],
                sync_excel=False,
            )
            schedule_excel_sync()

        return jsonify(
            {
                "ok": True,
                "employee": serialize_employee(updated_employee),
                "employees": [serialize_employee(item) for item in next_employees],
            }
        )

    @app.get("/api/providers")
    @staff_required
    def list_providers():
        providers = ensure_default_provider_record()
        cars = read_cars()
        slips = read_json(SLIPS_FILE)
        for provider in providers:
            provider["carCount"] = sum(car.get("providerId") == provider["id"] for car in cars)
            provider["slipCount"] = sum(slip.get("providerId") == provider["id"] for slip in slips)
        return jsonify({"ok": True, "providers": providers, "defaultProviderId": (find_default_provider(providers) or {}).get("id", "")})

    @app.get("/api/providers/<provider_id>")
    @admin_required
    def get_provider(provider_id: str):
        provider = next((normalize_provider_record(item) for item in read_json(PROVIDERS_FILE) if item.get("id") == provider_id), None)
        if not provider:
            return jsonify({"error": "Provider not found."}), 404
        cars = [car for car in read_cars() if car.get("providerId") == provider_id]
        slips = [slip for slip in read_json(SLIPS_FILE) if slip.get("providerId") == provider_id]
        return jsonify({"ok": True, "provider": provider, "cars": cars, "slips": slips})

    @app.post("/api/providers")
    @admin_required
    def create_provider():
        payload = request.get_json(silent=True) or {}
        name = clean_text(payload.get("name"))
        contact = normalize_contact_number(payload.get("contactNumber"))
        if not name or len(name) > 191 or not contact:
            return jsonify({"error": "Provider name and a valid contact number are required."}), 400
        with data_lock():
            providers = [normalize_provider_record(item) for item in read_json(PROVIDERS_FILE)]
            if any(item["name"].casefold() == name.casefold() for item in providers):
                return jsonify({"error": "A provider with this name already exists."}), 409
            provider = {"id": uuid.uuid4().hex, "name": name, "contactNumber": contact,
                        "isActive": True, "createdAt": timestamp_now(), "updatedAt": timestamp_now()}
            providers.append(provider)
            write_json(PROVIDERS_FILE, providers, sync_excel=False)
            workbook_ready = True
            try:
                sync_provider_workbook(provider)
            except Exception:
                workbook_ready = False
                app.logger.exception("Initial provider workbook creation failed for %s", provider["id"])
        record_audit("provider_created", "car_provider", provider["id"])
        schedule_excel_sync()
        return jsonify({"ok": True, "provider": provider, "workbookStatus": "ready" if workbook_ready else "pending"}), 201

    @app.put("/api/providers/<provider_id>")
    @admin_required
    def update_provider(provider_id: str):
        payload = request.get_json(silent=True) or {}
        with data_lock():
            providers = [normalize_provider_record(item) for item in read_json(PROVIDERS_FILE)]
            current = next((item for item in providers if item["id"] == provider_id), None)
            if not current:
                return jsonify({"error": "Provider not found."}), 404
            name = clean_text(payload.get("name", current["name"]))
            contact = normalize_contact_number(payload.get("contactNumber", current["contactNumber"]))
            if not name or len(name) > 191 or not contact:
                return jsonify({"error": "Provider name and a valid contact number are required."}), 400
            if any(item["id"] != provider_id and item["name"].casefold() == name.casefold() for item in providers):
                return jsonify({"error": "A provider with this name already exists."}), 409
            updated = {**current, "name": name, "contactNumber": contact,
                       "isActive": bool(payload.get("isActive", current["isActive"])), "updatedAt": timestamp_now()}
            write_json(PROVIDERS_FILE, [updated if item["id"] == provider_id else item for item in providers], sync_excel=False)
        record_audit("provider_updated", "car_provider", provider_id)
        schedule_excel_sync()
        return jsonify({"ok": True, "provider": updated})

    @app.get("/api/providers/<provider_id>/workbook")
    @admin_required
    def download_provider_workbook(provider_id: str):
        provider = next((normalize_provider_record(item) for item in read_json(PROVIDERS_FILE) if item.get("id") == provider_id), None)
        if not provider:
            return jsonify({"error": "Provider not found."}), 404
        try:
            sync_provider_workbook(provider)
            for slip in read_json(SLIPS_FILE):
                if slip.get("providerId") == provider_id:
                    sync_provider_workbook(provider, slip)
        except Exception:
            app.logger.exception("Provider workbook sync failed for provider %s", provider_id)
            return jsonify({"error": "Provider workbook is unavailable; retry the sync from this module."}), 503
        return send_file(provider_workbook_path(provider), as_attachment=True, download_name=f"TIC Provider - {secure_filename(provider['name'])}.xlsx")

    @app.post("/api/providers/<provider_id>/workbook/retry")
    @admin_required
    def retry_provider_workbook(provider_id: str):
        provider = next((normalize_provider_record(item) for item in read_json(PROVIDERS_FILE) if item.get("id") == provider_id), None)
        if not provider:
            return jsonify({"error": "Provider not found."}), 404
        try:
            for slip in read_json(SLIPS_FILE):
                if slip.get("providerId") == provider_id:
                    sync_provider_workbook(provider, slip)
                elif slip.get("previousProviderId") == provider_id:
                    sync_provider_workbook(provider)
        except Exception:
            app.logger.exception("Provider workbook retry failed for %s", provider_id)
            return jsonify({"error": "Provider workbook sync still failed. Try again after checking storage permissions."}), 503
        pending_file = DATA_DIR / "provider_excel_pending.json"
        if pending_file.exists():
            pending = [item for item in read_json(pending_file) if provider_id not in {item.get("providerId"), item.get("previousProviderId")}]
            write_json(pending_file, pending, sync_excel=False)
        return jsonify({"ok": True, "message": "Provider workbook is up to date."})

    @app.get("/api/drivers")
    @staff_required
    def list_drivers():
        return jsonify({"ok": True, "drivers": [normalize_driver_record(item) for item in read_json(DRIVERS_FILE)]})

    @app.get("/api/drivers/<driver_id>")
    @admin_required
    def get_driver(driver_id: str):
        driver = next((normalize_driver_record(item) for item in read_json(DRIVERS_FILE) if item.get("id") == driver_id), None)
        if not driver:
            return jsonify({"error": "Driver not found."}), 404
        history = [slip for slip in read_json(SLIPS_FILE) if slip.get("driverId") == driver_id]
        return jsonify({"ok": True, "driver": driver, "slips": history})

    @app.post("/api/drivers")
    @admin_required
    def create_driver():
        payload = request.get_json(silent=True) or {}
        name = clean_text(payload.get("name"))
        contact = normalize_contact_number(payload.get("contactNumber"))
        if not name or len(name) > 191 or not contact:
            return jsonify({"error": "Driver name and a valid contact number are required."}), 400
        with data_lock():
            drivers = [normalize_driver_record(item) for item in read_json(DRIVERS_FILE)]
            if any(item["name"].casefold() == name.casefold() and item["contactNumber"] == contact for item in drivers):
                return jsonify({"error": "This driver already exists."}), 409
            driver = {"id": uuid.uuid4().hex, "name": name, "contactNumber": contact,
                      "isActive": True, "createdAt": timestamp_now(), "updatedAt": timestamp_now()}
            drivers.append(driver)
            write_json(DRIVERS_FILE, drivers, sync_excel=False)
        record_audit("driver_created", "driver", driver["id"])
        return jsonify({"ok": True, "driver": driver}), 201

    @app.put("/api/drivers/<driver_id>")
    @admin_required
    def update_driver(driver_id: str):
        payload = request.get_json(silent=True) or {}
        with data_lock():
            drivers = [normalize_driver_record(item) for item in read_json(DRIVERS_FILE)]
            current = next((item for item in drivers if item["id"] == driver_id), None)
            if not current:
                return jsonify({"error": "Driver not found."}), 404
            name = clean_text(payload.get("name", current["name"]))
            contact = normalize_contact_number(payload.get("contactNumber", current["contactNumber"]))
            if not name or len(name) > 191 or not contact:
                return jsonify({"error": "Driver name and a valid contact number are required."}), 400
            if any(item["id"] != driver_id and item["name"].casefold() == name.casefold() and item["contactNumber"] == contact for item in drivers):
                return jsonify({"error": "This driver already exists."}), 409
            updated = {**current, "name": name, "contactNumber": contact,
                       "isActive": bool(payload.get("isActive", current["isActive"])), "updatedAt": timestamp_now()}
            write_json(DRIVERS_FILE, [updated if item["id"] == driver_id else item for item in drivers], sync_excel=False)
        record_audit("driver_updated", "driver", driver_id)
        return jsonify({"ok": True, "driver": updated})

    @app.get("/api/cars")
    @staff_required
    def list_cars():
        restore_fleet_cache_if_missing(app.logger)
        providers = {item["id"]: item["name"] for item in (normalize_provider_record(row) for row in read_json(PROVIDERS_FILE))}
        cars = [{**car, "providerName": providers.get(car.get("providerId", ""), "")} for car in read_cars()]
        return jsonify({"ok": True, "cars": cars})

    @app.post("/api/cars")
    @admin_required
    def create_car():
        payload = request.get_json(silent=True) or {}
        car = normalize_car_record(payload)
        if payload.get("providerId"):
            provider = next((normalize_provider_record(item) for item in read_json(PROVIDERS_FILE) if item.get("id") == payload.get("providerId")), None)
            if not provider or not provider["isActive"]:
                return jsonify({"error": "Select an active registered car provider."}), 400
            car["model"] = clean_text(payload.get("model") or payload.get("carModel"))
            if len(car["car_number"]) > 80 or len(car["model"]) > 191:
                return jsonify({"error": "Car registration must be at most 80 characters and model at most 191 characters."}), 400
            car["providerId"] = provider["id"]
            car["isActive"] = payload.get("isActive", True) is not False
            car["id"] = clean_text(payload.get("id")) or uuid.uuid4().hex
        missing_fields = [key for key, value in car.items() if key in {"car_number", "model" if payload.get("providerId") else "car_number"} and not value]
        if missing_fields:
            return jsonify({"error": "Car registration and model are required.", "fields": missing_fields}), 400

        with data_lock():
            cars = read_cars()
            if any(item["car_number"] == car["car_number"] for item in cars):
                return jsonify({"error": "Car number already exists."}), 409

            cars.append(car)
            cars.sort(key=lambda item: item["car_number"])
            write_json(CARS_FILE, cars, sync_excel=not bool(payload.get("providerId")))
        record_audit("car_created", "car", car["car_number"], providerId=car.get("providerId", ""))
        return jsonify({"ok": True, "car": car, "cars": cars}), 201

    @app.put("/api/cars/<car_number>")
    @admin_required
    def update_car(car_number: str):
        original_car_number = normalize_car_number(car_number)
        updated_car = normalize_car_record(request.get_json(silent=True) or {})
        payload = request.get_json(silent=True) or {}
        if payload.get("providerId"):
            provider = next((normalize_provider_record(item) for item in read_json(PROVIDERS_FILE) if item.get("id") == payload.get("providerId")), None)
            if not provider or not provider["isActive"]:
                return jsonify({"error": "Select an active registered car provider."}), 400
            updated_car.update({"id": clean_text(payload.get("id")) or uuid.uuid4().hex,
                                "model": clean_text(payload.get("model") or payload.get("carModel")),
                                "providerId": provider["id"],
                                "isActive": payload.get("isActive", True) is not False})
            if len(updated_car["car_number"]) > 80 or len(updated_car["model"]) > 191:
                return jsonify({"error": "Car registration must be at most 80 characters and model at most 191 characters."}), 400
        missing_fields = [key for key in ("car_number", "model") if payload.get("providerId") and not updated_car.get(key)]
        if missing_fields:
            return jsonify({"error": "Please fill all required car fields.", "fields": missing_fields}), 400

        with data_lock():
            cars = read_cars()
            existing = next((item for item in cars if item["car_number"] == original_car_number), None)
            if not existing:
                return jsonify({"error": "Car record not found."}), 404
            if not payload.get("id"):
                updated_car["id"] = existing.get("id", updated_car["id"])
            if "providerId" not in payload:
                updated_car["providerId"] = existing.get("providerId", "")
                updated_car["model"] = existing.get("model", "")
                updated_car["isActive"] = existing.get("isActive", True)
            if "driver_name" not in payload and "driverName" not in payload:
                updated_car["driver_name"] = existing.get("driver_name", "")
            if not any(key in payload for key in ("phone", "driverPhoneNumber", "driverNumber")):
                updated_car["phone"] = existing.get("phone", "")
            for field in ("category", "passengers", "ratePerKm", "rateLocal", "ac", "amenities", "luggage", "availability", "maintenanceStatus", "lastServiceDate", "odometerKm", "photoLabel"):
                if field not in payload:
                    updated_car[field] = existing.get(field, updated_car.get(field))

            if (
                updated_car["car_number"] != original_car_number
                and any(item["car_number"] == updated_car["car_number"] for item in cars)
            ):
                return jsonify({"error": "Car number already exists."}), 409

            next_cars = [
                updated_car if item["car_number"] == original_car_number else item
                for item in cars
            ]
            next_cars.sort(key=lambda item: item["car_number"])
            write_json(CARS_FILE, next_cars, sync_excel=not bool(payload.get("providerId")))
        record_audit("car_updated", "car", updated_car["car_number"], providerId=updated_car.get("providerId", ""))
        return jsonify({"ok": True, "car": updated_car, "cars": next_cars})

    @app.post("/api/slips")
    @staff_required
    def create_slip():
        payload = request.get_json(silent=True) or {}
        restore_fleet_cache_if_missing(app.logger)
        with data_lock():
            slips = read_json(SLIPS_FILE)
            cars = read_cars()
            selected_car_number = normalize_car_number(payload.get("carNumber") or payload.get("car_number"))
            provider_id = clean_text(payload.get("providerId"))
            providers = [normalize_provider_record(item) for item in read_json(PROVIDERS_FILE)]
            provider = next((item for item in providers if item["id"] == provider_id and item["isActive"]), None)
            if not provider:
                return jsonify({"error": "Select an active car provider. Amit Sahai must be added and active to use the default."}), 400
            selected_car = next((item for item in cars if item["car_number"] == selected_car_number
                                 and item.get("providerId") == provider_id and item.get("isActive") is not False), None)
            car_snapshot = (
                build_car_snapshot(selected_car)
                if selected_car else {}
            )
            if not car_snapshot.get("carNumber"):
                return jsonify({"error": "Select an active car associated with the selected provider.", "fields": ["carNumber"]}), 400
            driver_id = clean_text(payload.get("driverId"))
            driver = next((normalize_driver_record(item) for item in read_json(DRIVERS_FILE)
                           if item.get("id") == driver_id and item.get("isActive", True) is not False), None)
            if not driver:
                return jsonify({"error": "Select an active driver."}), 400
            car_snapshot.update({"driverName": driver["name"], "driverPhoneNumber": driver["contactNumber"],
                                 "driverNumber": driver["contactNumber"], "providerId": provider["id"],
                                 "providerName": provider["name"], "providerContactNumber": provider["contactNumber"],
                                 "carModel": selected_car.get("model", ""), "driverId": driver["id"]})

            slip_no = ""
            driver_token, driver_token_hash, driver_token_expires_at = create_driver_access_token()
            slip = {
                **car_snapshot,
                "guestName": clean_text(payload.get("guestName")),
                "guestMobile": normalize_phone(payload.get("guestMobile")),
                "slipNo": slip_no,
                "dutyDate": clean_text(payload.get("dutyDate")),
                "startTime": clean_text(payload.get("startTime")),
                "reportingPlace": clean_text(payload.get("reportingPlace")),
                "driverTokenHash": driver_token_hash,
                "driverTokenExpiresAt": driver_token_expires_at,
                "driverTokenRevokedAt": "",
                "driverSubmission": None,
                "createdBy": clean_text(session.get("employee_username") or session.get("admin_username")),
                "createdByRole": current_session_role(),
            }

            missing_fields = [
                label
                for label, value in (
                    ("carNumber", slip["carNumber"]),
                    ("driverName", slip["driverName"]),
                    ("driverPhoneNumber", slip["driverPhoneNumber"]),
                    ("guestName", slip["guestName"]),
                    ("guestMobile", slip["guestMobile"]),
                    ("dutyDate", slip["dutyDate"]),
                    ("startTime", slip["startTime"]),
                    ("reportingPlace", slip["reportingPlace"]),
                )
                if not value
            ]
            if missing_fields:
                return jsonify({"error": "Please fill all required owner fields.", "fields": missing_fields}), 400

            slip["createdAt"] = timestamp_now()
            if MYSQL_STORAGE:
                try:
                    slip = MYSQL_STORAGE.create_slip(slip)
                except DatabaseStorageError as exc:
                    raise StorageError("Unable to create the duty slip in MySQL.") from exc
                slip_no = slip["slipNo"]
            else:
                slip_no = generate_next_slip_number(slips)
                slip["slipNo"] = slip_no
                if any(item["slipNo"] == slip_no for item in slips):
                    return jsonify({"error": "Duty slip number already exists."}), 409
                slips.append(slip)
                write_json(SLIPS_FILE, slips)
                # Reserve the number permanently, so deleting this slip later
                # never hands the same number to a different booking.
                remember_issued_slip_number(slip_no)
        if MYSQL_STORAGE:
            schedule_excel_sync()
            schedule_google_drive_backup(f"duty slip {slip_no} created")
        try:
            sync_slip_to_provider_workbooks(slip)
        except Exception as exc:
            app.logger.exception("Provider workbook update failed for %s", slip_no)
            pending_file = DATA_DIR / "provider_excel_pending.json"
            pending = read_json(pending_file) if pending_file.exists() else []
            if not any(item.get("slipNo") == slip_no for item in pending):
                pending.append({"slipNo": slip_no, "providerId": slip.get("providerId", ""), "previousProviderId": slip.get("previousProviderId", ""), "error": str(exc)[:300], "updatedAt": timestamp_now()})
                write_json(pending_file, pending, sync_excel=False)
        response_slip = {**slip, "driverAccessToken": driver_token}
        return jsonify(
            {
                "ok": True,
                # The raw token is returned once for the WhatsApp handoff. It
                # is never written into the slip record or backup payload.
                "slip": response_slip,
                "driverAccessToken": driver_token,
                "driverTokenExpiresAt": driver_token_expires_at,
                "driverRecoveryGrant": "",
                "providerWorkbookStatus": "pending" if (DATA_DIR / "provider_excel_pending.json").exists() and any(item.get("slipNo") == slip_no for item in read_json(DATA_DIR / "provider_excel_pending.json")) else "updated",
            }
        ), 201

    @app.get("/api/slips/next-number")
    @staff_required
    def next_slip_number():
        return jsonify({"ok": True, "slipNo": generate_next_slip_number()})

    @app.post("/api/driver-links/lookup")
    def lookup_driver_link():
        if not allow_driver_link_lookup():
            return jsonify({"error": "Too many link checks. Wait a minute and try again."}), 429
        payload = request.get_json(silent=True) or {}
        token = clean_text(payload.get("token"))
        slip = find_slip_by_driver_token(token)
        if not slip:
            return jsonify({"error": "Driver link is invalid or expired."}), 403
        normalized_slip = {
            **slip,
            "carNumber": car_number_from_record(slip),
            "driverName": driver_name_from_record(slip),
            "driverPhoneNumber": driver_phone_from_record(slip),
            "driverNumber": driver_phone_from_record(slip),
            "driverSubmission": normalize_driver_submission(slip.get("driverSubmission")),
        }
        normalized_slip.pop("driverAccessToken", None)
        normalized_slip.pop("driverTokenHash", None)
        return jsonify({"ok": True, "slip": normalized_slip})

    @app.get("/api/slips/<slip_no>")
    def get_slip(slip_no: str):
        normalized = normalize_slip_number(slip_no)
        slip = find_slip_or_restore(normalized, request.args.get("grant"), request.args.get("token"))
        if not slip:
            return jsonify({"error": "Duty slip not found."}), 404
        if not driver_access_allowed(slip, request.args.get("token")):
            return jsonify({"error": "Driver link is invalid or expired."}), 403
        normalized_slip = {
            **slip,
            "carNumber": car_number_from_record(slip),
            "driverName": driver_name_from_record(slip),
            "driverPhoneNumber": driver_phone_from_record(slip),
            "driverNumber": driver_phone_from_record(slip),
            "driverSubmission": normalize_driver_submission(slip.get("driverSubmission")),
        }
        normalized_slip.pop("driverAccessToken", None)
        normalized_slip.pop("driverTokenHash", None)
        return jsonify({"ok": True, "slip": normalized_slip})

    @app.post("/api/slips/<slip_no>/driver-link")
    @staff_required
    def regenerate_driver_link(slip_no: str):
        normalized = normalize_slip_number(slip_no)
        with data_lock():
            slips = read_json(SLIPS_FILE)
            slip = next((item for item in slips if item.get("slipNo") == normalized), None)
            if not slip or slip_is_archived(slip):
                return jsonify({"error": "Active duty slip not found."}), 404
            raw_token, token_hash, expires_at = create_driver_access_token()
            updated = {
                **slip,
                "driverTokenHash": token_hash,
                "driverTokenExpiresAt": expires_at,
                "driverTokenRevokedAt": "",
                "updatedAt": timestamp_now(),
            }
            updated.pop("driverAccessToken", None)
            if MYSQL_STORAGE:
                try:
                    MYSQL_STORAGE.save_slip(updated)
                except DatabaseStorageError as exc:
                    raise StorageError("Unable to save the new driver link in MySQL.") from exc
            else:
                write_json(SLIPS_FILE, [updated if item.get("slipNo") == normalized else item for item in slips])
        record_audit("driver_link_regenerated", "duty_slip", normalized)
        schedule_google_drive_backup(f"driver link regenerated for {normalized}")
        return jsonify({"ok": True, "slipNo": normalized, "driverAccessToken": raw_token, "expiresAt": expires_at})

    @app.post("/api/slips/<slip_no>/driver-link/revoke")
    @staff_required
    def revoke_driver_link(slip_no: str):
        normalized = normalize_slip_number(slip_no)
        with data_lock():
            slips = read_json(SLIPS_FILE)
            slip = next((item for item in slips if item.get("slipNo") == normalized), None)
            if not slip or slip_is_archived(slip):
                return jsonify({"error": "Active duty slip not found."}), 404
            updated = {
                **slip,
                "driverTokenHash": "",
                "driverTokenExpiresAt": "",
                "driverTokenRevokedAt": timestamp_now(),
                "updatedAt": timestamp_now(),
            }
            updated.pop("driverAccessToken", None)
            if MYSQL_STORAGE:
                try:
                    MYSQL_STORAGE.save_slip(updated)
                except DatabaseStorageError as exc:
                    raise StorageError("Unable to revoke the driver link in MySQL.") from exc
            else:
                write_json(SLIPS_FILE, [updated if item.get("slipNo") == normalized else item for item in slips])
        record_audit("driver_link_revoked", "duty_slip", normalized)
        schedule_google_drive_backup(f"driver link revoked for {normalized}")
        return jsonify({"ok": True, "slipNo": normalized})

    @app.put("/api/slips/<slip_no>")
    @staff_required
    def update_slip(slip_no: str):
        normalized = normalize_slip_number(slip_no)
        payload = request.get_json(silent=True) or {}
        # Held from read to write, so a driver submission landing mid-edit is
        # not overwritten by this request's stale copy of the slip list.
        with data_lock():
            slips = read_json(SLIPS_FILE)
            existing = next((item for item in slips if item.get("slipNo") == normalized), None)
            if not existing:
                return jsonify({"error": "Duty slip not found."}), 404
            if not can_access_slip(existing):
                return jsonify({"error": "You do not have permission to edit this duty slip."}), 403
            if has_opening_submission(existing.get("driverSubmission")):
                return jsonify({"error": "A driver submission has started; booking details can no longer be changed."}), 409

            updated = {
                **existing,
                "guestName": clean_text(payload.get("guestName")),
                "guestMobile": normalize_phone(payload.get("guestMobile")),
                "dutyDate": clean_text(payload.get("dutyDate")),
                "startTime": clean_text(payload.get("startTime")),
                "reportingPlace": clean_text(payload.get("reportingPlace")),
                "updatedAt": timestamp_now(),
            }
            if any(key in payload for key in ("providerId", "carNumber", "driverId")):
                providers = [normalize_provider_record(item) for item in read_json(PROVIDERS_FILE)]
                provider_id = clean_text(payload.get("providerId", existing.get("providerId")))
                provider = next((item for item in providers if item["id"] == provider_id and item["isActive"]), None)
                cars = read_cars()
                car_number = normalize_car_number(payload.get("carNumber", existing.get("carNumber")))
                car = next((item for item in cars if item["car_number"] == car_number and item["providerId"] == provider_id and item["isActive"]), None)
                driver_id = clean_text(payload.get("driverId", existing.get("driverId")))
                driver = next((normalize_driver_record(item) for item in read_json(DRIVERS_FILE) if item.get("id") == driver_id and item.get("isActive", True) is not False), None)
                if not provider or not car or not driver:
                    return jsonify({"error": "Select an active provider, one of its cars, and an active driver."}), 400
                updated.update({"previousProviderId": clean_text(existing.get("providerId")),
                                "providerId": provider["id"], "providerName": provider["name"],
                                "providerContactNumber": provider["contactNumber"],
                                "carNumber": car["car_number"], "carModel": car["model"],
                                "driverId": driver["id"], "driverName": driver["name"],
                                "driverPhoneNumber": driver["contactNumber"], "driverNumber": driver["contactNumber"]})
            required = ("guestName", "guestMobile", "dutyDate", "startTime", "reportingPlace")
            missing = [field for field in required if not clean_text(updated.get(field))]
            if missing:
                return jsonify({"error": "Please fill all required booking fields.", "fields": missing}), 400

            if MYSQL_STORAGE:
                try:
                    MYSQL_STORAGE.save_slip(updated)
                except DatabaseStorageError as exc:
                    raise StorageError("Unable to update the duty slip in MySQL.") from exc
            else:
                write_json(SLIPS_FILE, [updated if item.get("slipNo") == normalized else item for item in slips])
        schedule_excel_sync()
        schedule_google_drive_backup(f"duty slip {normalized} updated")
        try:
            sync_slip_to_provider_workbooks(updated)
        except Exception:
            app.logger.exception("Provider workbook update failed for %s", normalized)
            pending_file = DATA_DIR / "provider_excel_pending.json"
            pending = read_json(pending_file) if pending_file.exists() else []
            pending = [item for item in pending if item.get("slipNo") != normalized]
            pending.append({"slipNo": normalized, "providerId": updated.get("providerId", ""), "previousProviderId": updated.get("previousProviderId", ""), "updatedAt": timestamp_now()})
            write_json(pending_file, pending, sync_excel=False)
        return jsonify({"ok": True, "slip": updated})

    @app.delete("/api/slips/<slip_no>")
    @admin_required
    def archive_or_delete_slip(slip_no: str):
        normalized = normalize_slip_number(slip_no)
        payload = request.get_json(silent=True) or {}
        permanent = bool(payload.get("permanent"))

        if permanent and not password_matches(
            clean_text(payload.get("ownerPassword")), app.config["ADMIN_PASSWORD_HASH"]
        ):
            return jsonify({"error": "Owner password confirmation is required."}), 403

        if MYSQL_STORAGE:
            try:
                slip = MYSQL_STORAGE.get_slip(normalized, include_archived=True)
            except DatabaseStorageError as exc:
                raise StorageError("Unable to load the duty slip from MySQL.") from exc
            if not slip:
                return jsonify({"error": "Duty slip not found."}), 404
            if permanent:
                if not MYSQL_STORAGE.permanently_delete_slip(normalized):
                    return jsonify({"error": "Archive the duty slip before permanently deleting it."}), 409
            elif not MYSQL_STORAGE.archive_slip(normalized, timestamp_now()):
                return jsonify({"error": "Duty slip is already archived."}), 409
        else:
            with data_lock():
                slips = read_json(SLIPS_FILE)
                slip = next((item for item in slips if item.get("slipNo") == normalized), None)
                if not slip:
                    return jsonify({"error": "Duty slip not found."}), 404

                if permanent:
                    if not slip_is_archived(slip):
                        return jsonify({"error": "Archive the duty slip before permanently deleting it."}), 409
                    write_json(
                        SLIPS_FILE,
                        [item for item in slips if item.get("slipNo") != normalized],
                        sync_excel=False,
                    )
                    write_json(
                        SUBMISSIONS_FILE,
                        [
                            item
                            for item in read_json(SUBMISSIONS_FILE)
                            if item.get("slipNo") != normalized
                        ],
                        sync_excel=False,
                    )
                else:
                    if slip_is_archived(slip):
                        return jsonify({"error": "Duty slip is already archived."}), 409
                    slip["archived"] = True
                    slip["archivedAt"] = timestamp_now()
                    write_json(SLIPS_FILE, slips, sync_excel=False)

        submission = normalize_driver_submission(slip.get("driverSubmission"))
        if not submission:
            submission = next(
                (item for item in read_json(SUBMISSIONS_FILE) if item.get("slipNo") == normalized),
                None,
            )

        if permanent:
            # Retain the record and its photos under data/deleted-records/ FIRST,
            # so they survive in the Google Drive backup, then drop the live copies.
            archive_deleted_slip_files(slip, submission, permanent=True)
            for image_path in (
                clean_text((submission or {}).get("openingImage")),
                clean_text((submission or {}).get("closingImage")),
            ):
                remove_uploaded_file(image_path)
            action = "permanently_deleted"
        else:
            # Keep a recoverable copy of the record and its photos on disk.
            archive_deleted_slip_files(slip, submission)
            action = "archived"

        schedule_excel_sync()
        record_audit(action, "duty_slip", normalized)
        schedule_google_drive_backup(f"duty slip {normalized} {action}")
        return jsonify({"ok": True, "slipNo": normalized, "action": action})

    @app.post("/api/slips/<slip_no>/restore")
    @admin_required
    def restore_archived_slip(slip_no: str):
        normalized = normalize_slip_number(slip_no)
        if MYSQL_STORAGE:
            try:
                restored = MYSQL_STORAGE.restore_slip(normalized, timestamp_now())
            except DatabaseStorageError as exc:
                raise StorageError("Unable to restore the duty slip from MySQL.") from exc
            if not restored:
                return jsonify({"error": "Archived duty slip not found."}), 404
        else:
            with data_lock():
                slips = read_json(SLIPS_FILE)
                slip = next((item for item in slips if item.get("slipNo") == normalized), None)
                if not slip or not slip_is_archived(slip):
                    return jsonify({"error": "Archived duty slip not found."}), 404
                slip.pop("archived", None)
                slip.pop("archivedAt", None)
                write_json(SLIPS_FILE, slips, sync_excel=False)
            remove_deleted_slip_archive(normalized)

        schedule_excel_sync()
        record_audit("restored", "duty_slip", normalized)
        schedule_google_drive_backup(f"duty slip {normalized} restored")
        return jsonify({"ok": True, "slipNo": normalized, "action": "restored"})

    @app.get("/api/slips/archived")
    @admin_required
    def archived_slips():
        try:
            limit = int(request.args.get("limit", "200"))
        except ValueError:
            return jsonify({"error": "Archive limit must be a number."}), 400
        if limit < 1:
            return jsonify({"error": "Archive limit must be a number."}), 400

        if MYSQL_STORAGE:
            try:
                slips = MYSQL_STORAGE.list_archived_slips(limit)
            except DatabaseStorageError as exc:
                raise StorageError("Unable to load archived duty slips from MySQL.") from exc
        else:
            slips = [item for item in read_json(SLIPS_FILE) if slip_is_archived(item)]
            slips.sort(key=lambda item: clean_text(item.get("archivedAt")), reverse=True)
            slips = slips[:limit]

        submissions = {item.get("slipNo"): item for item in read_json(SUBMISSIONS_FILE)}
        items = [
            build_combined_record(slip, slip.get("driverSubmission") or submissions.get(slip.get("slipNo")))
            | {"archivedAt": clean_text(slip.get("archivedAt"))}
            for slip in slips
        ]
        # owner.js reads `slips`; `items` is kept for older clients.
        return jsonify({"ok": True, "items": items, "slips": items})

    @app.get("/api/deleted-records")
    @admin_required
    def deleted_records():
        """Read-only view of permanently deleted duty slips."""
        try:
            limit = int(request.args.get("limit", "200"))
        except ValueError:
            return jsonify({"error": "Deleted-record limit must be a number."}), 400
        if limit < 1:
            return jsonify({"error": "Deleted-record limit must be a number."}), 400
        return jsonify({"ok": True, "items": read_deleted_slip_records(limit)})

    @app.get("/api/deleted-records/<slip_no>/images/<filename>")
    @admin_required
    def deleted_record_image(slip_no: str, filename: str):
        target = resolve_deleted_record_image(slip_no, filename)
        if target is None:
            return jsonify({"error": "Retained image not found."}), 404
        return send_file(target, mimetype="image/jpeg")

    @app.get("/api/audit-logs")
    @admin_required
    def audit_logs():
        try:
            limit = int(request.args.get("limit", "200"))
        except ValueError:
            return jsonify({"error": "Audit-log limit must be a number."}), 400
        if limit < 1:
            return jsonify({"error": "Audit-log limit must be a number."}), 400

        if MYSQL_STORAGE:
            try:
                logs = MYSQL_STORAGE.list_audit_logs(limit)
            except DatabaseStorageError as exc:
                raise StorageError("Unable to load audit logs from MySQL.") from exc
        else:
            # The file only appears once something has been audited; a fresh
            # install has nothing to show rather than a broken page.
            raw_logs = read_json(AUDIT_LOG_FILE) if AUDIT_LOG_FILE.exists() else []
            logs = list(reversed(raw_logs))[:limit]
        return jsonify({"ok": True, "logs": logs})

    @app.get("/api/submissions")
    @admin_required
    def submissions():
        slip_query = clean_text(request.args.get("slip"))
        duty_date = clean_text(request.args.get("date"))
        rows = build_dashboard_rows(slip_query, duty_date)
        return jsonify({"ok": True, "items": [row for row in rows if row["status"] == "Submitted"]})

    @app.get("/api/dashboard")
    @staff_required
    def dashboard():
        slip_query = clean_text(request.args.get("slip"))
        duty_date = clean_text(request.args.get("date"))
        rows = build_dashboard_rows(slip_query, duty_date)
        submitted_count = len([row for row in rows if row["status"] == "Submitted"])
        summary = {
            "total": len(rows),
            "submitted": submitted_count,
            "pending": len(rows) - submitted_count,
        }
        return jsonify({"ok": True, "summary": summary, "items": rows})

    @app.get("/api/exports/excel")
    @staff_required
    def download_excel_export():
        try:
            year, month = request_month_year()
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400

        base_url = f"{request.host_url.rstrip('/')}{application_script_root()}/"
        excel_file = ensure_monthly_excel_workbook(year, month, base_url)
        record_audit("download", "excel_export", f"{year}-{month:02d}", fileName=excel_file.name)
        with excel_file.open("rb") as source:
            excel_buffer = BytesIO(source.read())
        excel_buffer.seek(0)
        return send_file(
            excel_buffer,
            as_attachment=True,
            download_name=excel_file.name,
            mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )

    @app.get("/api/exports/images")
    @staff_required
    def download_image_export():
        try:
            year, month = request_month_year()
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400

        archive = build_image_export_archive(year, month)
        download_name = f"travel_info_center_images_{year}-{month:02d}.zip"
        record_audit("download", "image_export", f"{year}-{month:02d}", fileName=download_name)
        return send_file(
            archive,
            as_attachment=True,
            download_name=download_name,
            mimetype="application/zip",
        )

    @app.get("/api/reverse-geocode")
    def reverse_geocode():
        # Staff, or a driver holding a valid link. Left open, this is a free
        # proxy to Nominatim, which bans the server's IP when it is abused.
        if current_session_role() not in {"admin", "employee"}:
            driver_token = clean_text(request.headers.get("X-TIC-Driver-Token") or request.args.get("token"))
            slip = (
                find_slip_by_driver_token(driver_token)
                if request.headers.get("X-TIC-Driver-Token")
                else find_slip_or_restore(
                    request.args.get("slip"),
                    request.args.get("grant"),
                    driver_token,
                )
            )
            if not driver_access_allowed(slip, driver_token):
                return jsonify({"error": "Driver link is invalid or expired."}), 403

        latitude = normalize_coordinate(request.args.get("lat"), limit=90.0)
        longitude = normalize_coordinate(request.args.get("lon"), limit=180.0)
        if not latitude or not longitude:
            return jsonify({"error": "Latitude and longitude are required."}), 400

        lat = f"{float(latitude):.4f}"
        lon = f"{float(longitude):.4f}"
        cache_key = (float(lat), float(lon))
        now = utc_now()
        with geocode_cache_lock:
            cached = geocode_cache.get(cache_key)
            if cached and cached[0] > now:
                return jsonify({"ok": True, **cached[1], "cached": True})
            if cached:
                geocode_cache.pop(cache_key, None)

        nonlocal last_nominatim_request_at
        with geocode_cache_lock:
            if last_nominatim_request_at and (now - last_nominatim_request_at).total_seconds() < 1:
                return jsonify({"ok": False, "address": "", "city": "", "error": "Location lookup is busy. Coordinates will still be saved."}), 429
            last_nominatim_request_at = now

        try:
            response = requests.get(
                "https://nominatim.openstreetmap.org/reverse",
                params={"lat": lat, "lon": lon, "format": "jsonv2"},
                headers={
                    "User-Agent": "TravelInfoCenterDutySlip/1.0",
                    "Accept": "application/json",
                },
                timeout=8,
            )
            response.raise_for_status()
            payload = response.json()
            address = payload.get("display_name", "").strip()
            address_parts = payload.get("address", {})
            city = (
                address_parts.get("city")
                or address_parts.get("town")
                or address_parts.get("village")
                or address_parts.get("county")
                or ""
            )
            result = {"address": address, "city": city}
            with geocode_cache_lock:
                geocode_cache[cache_key] = (now + timedelta(hours=6), result)
                if len(geocode_cache) > 2000:
                    oldest = sorted(geocode_cache, key=lambda key: geocode_cache[key][0])[:250]
                    for key in oldest:
                        geocode_cache.pop(key, None)
            return jsonify({"ok": True, **result})
        except requests.RequestException:
            return jsonify(
                {
                    "ok": False,
                    "address": "",
                    "city": "",
                    "error": "Unable to fetch readable address right now.",
                }
            ), 502

    @app.post("/api/driver-submissions")
    def driver_submission():
        slip_no = normalize_slip_number(request.form.get("slipNo"))
        submission_mode = clean_text(request.form.get("submissionMode")).lower()
        start_meter = clean_text(request.form.get("startMeter"))
        close_date = clean_text(request.form.get("closeDate"))
        close_time = clean_text(request.form.get("closeTime"))
        close_meter = clean_text(request.form.get("closeMeter"))
        timestamp = clean_text(request.form.get("timestamp")) or timestamp_now()
        capture_id = clean_text(request.form.get("captureId"))[:100]
        address = clean_text(request.form.get("address"))
        city = clean_text(request.form.get("city"))
        latitude = normalize_coordinate(request.form.get("latitude"), limit=90.0)
        longitude = normalize_coordinate(request.form.get("longitude"), limit=180.0)
        if clean_text(request.form.get("latitude")) and not latitude:
            return jsonify({"error": "Latitude must be a number between -90 and 90."}), 400
        if clean_text(request.form.get("longitude")) and not longitude:
            return jsonify({"error": "Longitude must be a number between -180 and 180."}), 400
        if submission_mode not in {"opening", "closing"}:
            return jsonify({"error": "Invalid driver submission mode."}), 400
        if not address:
            address = f"Lat: {latitude}, Lng: {longitude}" if latitude and longitude else "Location unavailable"
        opening_file = request.files.get("openingImage")
        closing_file = request.files.get("closingImage")
        opening_image_path = ""
        closing_image_path = ""
        old_opening_image = ""
        old_closing_image = ""
        try:
            with data_lock():
                slip = find_slip_or_restore(
                    slip_no,
                    request.form.get("driverGrant"),
                    request.form.get("driverToken"),
                )
                if not slip:
                    return jsonify({"error": "Duty slip not found."}), 404
                if not driver_access_allowed(slip, request.form.get("driverToken")):
                    return jsonify({"error": "Driver link is invalid or expired."}), 403
                slips = read_json(SLIPS_FILE)
                submissions_data = read_json(SUBMISSIONS_FILE)
                existing = next((item for item in submissions_data if item["slipNo"] == slip_no), None)
                existing_status = submission_status_from_record(existing)
                normalized_existing = normalize_driver_submission(existing)
                now = timestamp_now()
                base_submission = build_submission_snapshot_from_slip(slip)

                existing_capture_id = clean_text(
                    (existing or {}).get("openingCaptureId")
                    if submission_mode == "opening"
                    else (existing or {}).get("closingCaptureId")
                )
                if capture_id and existing_capture_id == capture_id and normalized_existing:
                    return jsonify({"ok": True, "submission": normalized_existing, "duplicate": True}), 200

                if submission_mode == "opening":
                    if existing_status == "opening_saved":
                        return jsonify(
                            {
                                "error": "Opening details are already saved for this duty slip. Submit the closing details when the duty ends.",
                            }
                        ), 409
                    if existing_status == "completed":
                        return jsonify({"error": "Closing details were already submitted for this duty slip."}), 409

                    missing_fields = [
                        label
                        for label, value in (
                            ("startMeter", start_meter),
                            ("timestamp", timestamp),
                        )
                        if not value
                    ]
                    if opening_file is None:
                        missing_fields.append("openingImage")
                    if missing_fields:
                        return jsonify(
                            {
                                "error": "Please complete the opening details and capture the opening dashboard image.",
                                "fields": sorted(set(missing_fields)),
                            }
                        ), 400

                    try:
                        start_meter_value = float(start_meter)
                    except ValueError:
                        return jsonify({"error": "Start meter must be numeric."}), 400

                    opening_image_path = save_image(opening_file, "opening", slip_no, timestamp)
                    old_opening_image = clean_text(existing.get("openingImage")) if existing else ""
                    submission = {
                        **base_submission,
                        "submissionStatus": "opening_saved",
                        "startMeter": start_meter_value,
                        "closeDate": "",
                        "closeTime": "",
                        "closeMeter": "",
                        "openingImage": opening_image_path,
                        "closingImage": "",
                        "timestamp": timestamp,
                        "latitude": latitude,
                        "longitude": longitude,
                        "address": address,
                        "city": city,
                        "openingLatitude": latitude,
                        "openingLongitude": longitude,
                        "openingAddress": address,
                        "openingCity": city,
                        "closingLatitude": "",
                        "closingLongitude": "",
                        "closingAddress": "",
                        "closingCity": "",
                        "openingSavedAt": now,
                        "openingCaptureId": capture_id,
                        "closingCaptureId": "",
                        "updatedAt": now,
                        "submittedAt": "",
                    }
                else:
                    if existing_status == "pending" or not existing:
                        return jsonify({"error": "Save the opening details first, then submit the closing details later."}), 400
                    if existing_status == "completed":
                        return jsonify({"error": "Closing details were already submitted for this duty slip."}), 409

                    missing_fields = [
                        label
                        for label, value in (
                            ("closeDate", close_date),
                            ("closeTime", close_time),
                            ("closeMeter", close_meter),
                            ("timestamp", timestamp),
                        )
                        if not value
                    ]
                    if closing_file is None:
                        missing_fields.append("closingImage")
                    if missing_fields:
                        return jsonify(
                            {
                                "error": "Please complete the closing details and capture the closing dashboard image.",
                                "fields": sorted(set(missing_fields)),
                            }
                        ), 400

                    try:
                        start_meter_value = float(existing.get("startMeter"))
                        close_meter_value = float(close_meter)
                    except (TypeError, ValueError):
                        return jsonify({"error": "Meter readings must be numeric."}), 400

                    if close_meter_value < start_meter_value:
                        return jsonify({"error": "Close meter cannot be less than start meter."}), 400

                    if not clean_text(existing.get("openingImage")):
                        return jsonify({"error": "Opening dashboard image is missing. Save the opening details again first."}), 400

                    closing_image_path = save_image(
                        closing_file,
                        "closing",
                        slip_no,
                        timestamp,
                        submission_start_value(normalized_existing or existing),
                    )
                    old_closing_image = clean_text(existing.get("closingImage"))
                    submission = {
                        **base_submission,
                        "submissionStatus": "completed",
                        "startMeter": normalized_existing.get("startMeter") if normalized_existing else existing.get("startMeter"),
                        "closeDate": close_date,
                        "closeTime": close_time,
                        "closeMeter": close_meter_value,
                        "openingImage": normalized_existing.get("openingImage", "") if normalized_existing else existing.get("openingImage", ""),
                        "closingImage": closing_image_path,
                        "timestamp": timestamp,
                        "latitude": latitude,
                        "longitude": longitude,
                        "address": address,
                        "city": city,
                        "openingLatitude": normalized_existing.get("openingLatitude", "") if normalized_existing else "",
                        "openingLongitude": normalized_existing.get("openingLongitude", "") if normalized_existing else "",
                        "openingAddress": normalized_existing.get("openingAddress", "") if normalized_existing else "",
                        "openingCity": normalized_existing.get("openingCity", "") if normalized_existing else "",
                        "closingLatitude": latitude,
                        "closingLongitude": longitude,
                        "closingAddress": address,
                        "closingCity": city,
                        "openingSavedAt": clean_text(
                            (
                                normalized_existing.get("openingSavedAt")
                                if normalized_existing
                                else existing.get("openingSavedAt")
                            )
                            or existing.get("updatedAt")
                            or now
                        ),
                        "openingCaptureId": clean_text(existing.get("openingCaptureId")),
                        "closingCaptureId": capture_id,
                        "updatedAt": now,
                        "submittedAt": now,
                    }

                if MYSQL_STORAGE:
                    try:
                        MYSQL_STORAGE.save_driver_submission(slip_no, submission)
                    except DatabaseStorageError as exc:
                        raise StorageError("Unable to save the driver submission in MySQL.") from exc
                else:
                    submissions_without_current = [item for item in submissions_data if item["slipNo"] != slip_no]
                    submissions_without_current.append(submission)
                    submissions_data = sort_submissions(submissions_without_current)

                    updated_slips = []
                    for item in slips:
                        if item["slipNo"] == slip_no:
                            updated_slips.append({**item, "driverSubmission": submission})
                        else:
                            updated_slips.append(item)

                    write_json(SUBMISSIONS_FILE, submissions_data, sync_excel=False)
                    write_json(SLIPS_FILE, updated_slips)
            if MYSQL_STORAGE:
                schedule_excel_sync()
                schedule_google_drive_backup(f"driver submission for {slip_no} updated")
            if old_opening_image and old_opening_image != opening_image_path:
                remove_uploaded_file(old_opening_image)
            if old_closing_image and old_closing_image != closing_image_path:
                remove_uploaded_file(old_closing_image)
            return jsonify({"ok": True, "submission": submission}), 201
        except ValueError as exc:
            remove_uploaded_file(opening_image_path)
            remove_uploaded_file(closing_image_path)
            return jsonify({"error": str(exc)}), 400
        except Exception:
            remove_uploaded_file(opening_image_path)
            remove_uploaded_file(closing_image_path)
            raise

    @app.errorhandler(404)
    def not_found(_error):
        if request.path.startswith("/api/"):
            return jsonify({"error": "Resource not found."}), 404
        return "Page not found.", 404

    @app.errorhandler(413)
    def too_large(_error):
        return jsonify({"error": "Upload too large. Keep each image under 20MB."}), 413

    @app.errorhandler(StorageError)
    def handle_storage_error(error):
        app.logger.exception("Storage error: %s", error)
        if request.path.startswith("/api/"):
            return jsonify({"error": str(error)}), 500
        return str(error), 500

    @app.errorhandler(Exception)
    def handle_error(error):
        # HTTPException covers Werkzeug's own answers -- 405 on a wrong method,
        # 400 on a malformed request. Those are already correct replies, so let
        # them through rather than relabelling them as a server fault.
        if isinstance(error, HTTPException):
            if request.path.startswith("/api/"):
                return jsonify({"error": error.description}), error.code
            return error
        app.logger.exception("Unhandled error: %s", error)
        return jsonify({"error": "Something went wrong on the server."}), 500

    return app


app = create_app()


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "3000"))
    app.run(host="0.0.0.0", port=port, debug=False)
