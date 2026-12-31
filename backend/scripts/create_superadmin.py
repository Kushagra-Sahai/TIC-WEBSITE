from datetime import datetime, timezone
import getpass
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.core.security import hash_password
from app.database import db

employee_id = os.getenv("BOOTSTRAP_SUPERADMIN_ID", "TIC-EMP-0001").strip().upper()
name = os.getenv("BOOTSTRAP_SUPERADMIN_NAME", "Amit Sahai").strip()
email = os.getenv("BOOTSTRAP_SUPERADMIN_EMAIL", "").strip().lower()


def normalized_name(value: object) -> str:
    return " ".join(str(value or "").split()).casefold()


if not employee_id or normalized_name(name) != "amit sahai":
    raise SystemExit("Bootstrap requires a non-empty employee ID and BOOTSTRAP_SUPERADMIN_NAME=Amit Sahai.")


same_id = db.employees.find_one({"employee_id": employee_id})
amit_records = [
    row for row in db.employees.find({}, {"employee_id": 1, "name": 1, "role": 1, "active": 1})
    if normalized_name(row.get("name")) == normalized_name(name)
]
if same_id:
    if (
        normalized_name(same_id.get("name")) == normalized_name(name)
        and same_id.get("role") == "super-admin"
        and same_id.get("active") is True
    ):
        print(f"Super Admin account already exists: {employee_id}")
        raise SystemExit(0)
    raise SystemExit(
        f"Refusing bootstrap: {employee_id} already belongs to another or differently configured account. "
        "Review the employee inventory and use the approved migration process."
    )
if amit_records:
    ids = ", ".join(sorted(str(row.get("employee_id", "unknown")) for row in amit_records))
    raise SystemExit(
        f"Refusing bootstrap: an Amit Sahai record already exists under employee ID(s) {ids}. "
        "Review and migrate the existing identity instead of creating another account."
    )

password = getpass.getpass("New super-admin password (12+ characters): ")
if len(password) < 12:
    raise SystemExit("Password must be at least 12 characters")
now = datetime.now(timezone.utc)
result = db.employees.update_one(
    {"employee_id": employee_id},
    {"$setOnInsert": {"employee_id": employee_id, "name": name, "email": email or None,
                       "mobile": "", "department": "Executive Management", "job_title": "Super Admin",
                       "role": "super-admin", "custom_permissions": {}, "joining_date": now.date().isoformat(),
                       "active": True, "account_status": "active", "created_by": "bootstrap",
                       "created_at": now, "password_hash": hash_password(password), "login_history": []}},
    upsert=True,
)
if result.upserted_id is None:
    raise SystemExit("Bootstrap did not create a new account. Inspect the account inventory before retrying.")
print(f"Super Admin account created: {employee_id}")
