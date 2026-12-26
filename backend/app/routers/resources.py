"""Common authenticated CRUD for operational records with collection allowlisting."""
from datetime import datetime, timezone
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from ..database import db
from ..dependencies import current_staff, require_csrf
from ..core.permissions import allows

router = APIRouter(prefix="/api/v1", tags=["business records"])
RESOURCES = {
    "customers": "customers", "vehicles": "vehicles", "drivers": "drivers", "trips": "trips",
    "enquiries": "enquiries", "quotations": "quotations", "invoices": "invoices", "payments": "payments",
    "corporate-clients": "corporate_clients", "tasks": "tasks", "packages": "packages",
    "destinations": "destinations", "notifications": "notifications", "website-content": "website_content",
}
PROTECTED_FIELDS = {"password", "password_hash", "role", "permissions", "custom_permissions", "_id"}


class RecordBody(BaseModel):
    data: dict


def clean(doc: dict) -> dict:
    doc = dict(doc)
    doc["id"] = str(doc.pop("_id"))
    return doc


@router.post("/{resource}", status_code=201)
def create_record(resource: str, body: RecordBody, staff: dict = Depends(current_staff), _: None = Depends(require_csrf)):
    collection = RESOURCES.get(resource)
    if not collection or not allows(staff["role"], resource, "create"):
        raise HTTPException(403, "Create permission denied")
    if PROTECTED_FIELDS.intersection(body.data):
        raise HTTPException(422, "Protected fields cannot be set here")
    now = datetime.now(timezone.utc)
    doc = {**body.data, "created_at": now, "updated_at": now, "created_by": staff["employee_id"]}
    result = db[collection].insert_one(doc)
    db.audit_logs.insert_one({"actor_id": str(staff["_id"]), "action": f"{resource}_created", "record_id": str(result.inserted_id), "created_at": now})
    return clean({"_id": result.inserted_id, **doc})


@router.get("/{resource}")
def list_records(resource: str, staff: dict = Depends(current_staff), search: str | None = None,
                 skip: int = Query(0, ge=0), limit: int = Query(50, ge=1, le=200)):
    collection = RESOURCES.get(resource)
    if not collection or not allows(staff["role"], resource, "read"):
        raise HTTPException(403, "Read permission denied")
    query: dict = {}
    if staff["role"] == "employee":
        query["assigned_employee_id"] = staff["employee_id"]
    if search:
        query["$or"] = [{"name": {"$regex": search, "$options": "i"}}, {"reference": {"$regex": search, "$options": "i"}}, {"phone": {"$regex": search, "$options": "i"}}]
    coll = db[collection]
    return {"items": [clean(x) for x in coll.find(query).sort("created_at", -1).skip(skip).limit(limit)], "total": coll.count_documents(query), "skip": skip, "limit": limit}


@router.get("/{resource}/{record_id}")
def get_record(resource: str, record_id: str, staff: dict = Depends(current_staff)):
    collection = RESOURCES.get(resource)
    if not collection or not allows(staff["role"], resource, "read"):
        raise HTTPException(403, "Read permission denied")
    query = {"_id": ObjectId(record_id)} if ObjectId.is_valid(record_id) else {"reference": record_id}
    if staff["role"] == "employee": query["assigned_employee_id"] = staff["employee_id"]
    doc = db[collection].find_one(query)
    if not doc: raise HTTPException(404, "Record not found")
    return clean(doc)


@router.patch("/{resource}/{record_id}")
def update_record(resource: str, record_id: str, body: RecordBody, staff: dict = Depends(current_staff), _: None = Depends(require_csrf)):
    collection = RESOURCES.get(resource)
    if not collection or not allows(staff["role"], resource, "update"):
        raise HTTPException(403, "Update permission denied")
    if PROTECTED_FIELDS.intersection(body.data):
        raise HTTPException(422, "Protected fields cannot be changed here")
    query = {"_id": ObjectId(record_id)} if ObjectId.is_valid(record_id) else {"reference": record_id}
    if staff["role"] == "employee": query["assigned_employee_id"] = staff["employee_id"]
    doc = db[collection].find_one_and_update(query, {"$set": {**body.data, "updated_at": datetime.now(timezone.utc), "updated_by": staff["employee_id"]}}, return_document=True)
    if not doc: raise HTTPException(404, "Record not found or not assigned to you")
    db.audit_logs.insert_one({"actor_id": str(staff["_id"]), "action": f"{resource}_updated", "record_id": str(doc["_id"]), "created_at": datetime.now(timezone.utc)})
    return clean(doc)
