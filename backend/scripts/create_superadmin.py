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
password = getpass.getpass("New super-admin password (12+ characters): ")
if len(password) < 12:
    raise SystemExit("Password must be at least 12 characters")
now = datetime.now(timezone.utc)
db.employees.update_one(
    {"employee_id": employee_id},
    {"$setOnInsert": {"employee_id": employee_id, "name": name, "email": email or None,
                       "mobile": "", "department": "Executive Management", "job_title": "Super Admin",
                       "role": "super-admin", "custom_permissions": {}, "joining_date": now.date().isoformat(),
                       "active": True, "account_status": "active", "created_by": "bootstrap",
                       "created_at": now, "password_hash": hash_password(password), "login_history": []}},
    upsert=True,
)
print(f"Super Admin account is ready: {employee_id}")
