from datetime import datetime, timezone
import secrets
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, EmailStr, Field
from ..database import db
from ..dependencies import current_staff, require_csrf
from ..core.permissions import allows
from ..core.security import hash_password

router = APIRouter(prefix="/api/v1/staff/employees", tags=["employees"])
ROLES = {"super-admin", "admin", "booking-manager", "accounts-manager", "fleet-manager", "employee"}


class EmployeeCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    mobile: str = Field(min_length=7, max_length=30)
    department: str = Field(min_length=2, max_length=100)
    job_title: str = Field(min_length=2, max_length=100)
    role: str
    password: str = Field(min_length=12, max_length=256)


class EmployeeUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    email: EmailStr | None = None
    mobile: str | None = Field(default=None, min_length=7, max_length=30)
    department: str | None = Field(default=None, min_length=2, max_length=100)
    job_title: str | None = Field(default=None, min_length=2, max_length=100)
    role: str | None = None


def require_manager(staff: dict):
    if not allows(staff["role"], "employees", "create"):
        raise HTTPException(403, "Employee administration permission required")


def public_employee(doc: dict) -> dict:
    doc = dict(doc)
    doc["id"] = str(doc.pop("_id"))
    doc.pop("password_hash", None)
    doc.pop("login_history", None)
    return doc


@router.post("")
def create_employee(body: EmployeeCreate, staff: dict = Depends(current_staff), _: None = Depends(require_csrf)):
    require_manager(staff)
    if body.role not in ROLES or body.role == "super-admin" and staff["role"] != "super-admin":
        raise HTTPException(403, "Cannot assign this role")
    seq = db.counters.find_one_and_update({"_id": "employee_id"}, {"$inc": {"value": 1}}, upsert=True, return_document=True)
    employee_id = f"TIC-EMP-{seq['value']:04d}"
    now = datetime.now(timezone.utc)
    doc = {"employee_id": employee_id, "name": body.name.strip(), "email": str(body.email).lower(), "mobile": body.mobile,
           "department": body.department, "job_title": body.job_title, "role": body.role, "custom_permissions": {},
           "joining_date": now.date().isoformat(), "active": True, "account_status": "active", "created_by": staff["employee_id"],
           "created_at": now, "password_hash": hash_password(body.password), "login_history": []}
    try:
        result = db.employees.insert_one(doc)
    except Exception as exc:
        if "duplicate key" in str(exc).lower():
            raise HTTPException(409, "Email or Employee ID already exists")
        raise
    db.audit_logs.insert_one({"actor_id": str(staff["_id"]), "action": "employee_created", "record_id": str(result.inserted_id), "created_at": now})
    return public_employee({"_id": result.inserted_id, **{k: v for k, v in doc.items() if k != "password_hash"}})


@router.get("")
def list_employees(staff: dict = Depends(current_staff), limit: int = Query(50, ge=1, le=200), skip: int = Query(0, ge=0)):
    if not allows(staff["role"], "employees", "read"):
        raise HTTPException(403, "Employee directory permission required")
    return {"items": [public_employee(x) for x in db.employees.find().sort("created_at", -1).skip(skip).limit(limit)], "total": db.employees.count_documents({}), "limit": limit, "skip": skip}


@router.get("/{employee_id}")
def get_employee(employee_id: str, staff: dict = Depends(current_staff)):
    if not allows(staff["role"], "employees", "read"):
        raise HTTPException(403, "Employee directory permission required")
    doc = db.employees.find_one({"employee_id": employee_id.upper()})
    if not doc:
        raise HTTPException(404, "Employee not found")
    return public_employee(doc)


@router.put("/{employee_id}")
def update_employee(employee_id: str, body: EmployeeUpdate, staff: dict = Depends(current_staff), _: None = Depends(require_csrf)):
    require_manager(staff)
    values = body.model_dump(exclude_unset=True, exclude_none=True)
    if "role" in values and (values["role"] not in ROLES or values["role"] == "super-admin" and staff["role"] != "super-admin"):
        raise HTTPException(403, "Cannot assign this role")
    if "email" in values:
        values["email"] = str(values["email"]).lower()
    values["updated_at"] = datetime.now(timezone.utc)
    result = db.employees.find_one_and_update({"employee_id": employee_id.upper()}, {"$set": values}, return_document=True)
    if not result:
        raise HTTPException(404, "Employee not found")
    return public_employee(result)


@router.patch("/{employee_id}/status")
def employee_status(employee_id: str, active: bool, staff: dict = Depends(current_staff), _: None = Depends(require_csrf)):
    require_manager(staff)
    if employee_id.upper() == staff["employee_id"] and not active:
        raise HTTPException(400, "You cannot deactivate your own account")
    result = db.employees.find_one_and_update({"employee_id": employee_id.upper()}, {"$set": {"active": active, "account_status": "active" if active else "inactive", "updated_at": datetime.now(timezone.utc)}}, return_document=True)
    if not result:
        raise HTTPException(404, "Employee not found")
    if not active:
        db.refresh_sessions.delete_many({"employee_id": employee_id.upper()})
    return public_employee(result)


@router.post("/{employee_id}/reset-password")
def reset_password(employee_id: str, password: str, staff: dict = Depends(current_staff), _: None = Depends(require_csrf)):
    require_manager(staff)
    if len(password) < 12:
        raise HTTPException(422, "Password must be at least 12 characters")
    result = db.employees.update_one({"employee_id": employee_id.upper()}, {"$set": {"password_hash": hash_password(password), "updated_at": datetime.now(timezone.utc)}})
    if not result.matched_count:
        raise HTTPException(404, "Employee not found")
    db.refresh_sessions.delete_many({"employee_id": employee_id.upper()})
    return {"ok": True}
