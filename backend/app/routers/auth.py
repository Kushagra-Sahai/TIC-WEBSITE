from datetime import datetime, timedelta, timezone
import hashlib
import secrets
import time
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from pymongo import ReturnDocument
from ..config import settings
from ..database import db
from ..dependencies import current_staff, require_csrf
from ..core.security import decode_token, hash_password, issue_token, verify_password
import jwt

router = APIRouter(prefix="/api/v1/staff/auth", tags=["staff authentication"])
attempts: dict[str, list[float]] = {}


class LoginBody(BaseModel):
    employee_id: str = Field(min_length=3, max_length=32)
    password: str = Field(min_length=1, max_length=256)


def set_session(response: Response, access: str, refresh: str, csrf: str) -> None:
    common = {"secure": settings.cookie_secure, "httponly": True, "samesite": settings.cookie_samesite, "path": "/api/v1/staff"}
    response.set_cookie("tic_access", access, max_age=settings.access_minutes * 60, **common)
    response.set_cookie("tic_refresh", refresh, max_age=settings.refresh_days * 86400, **common)
    response.set_cookie("tic_csrf", csrf, max_age=settings.refresh_days * 86400, httponly=False, secure=settings.cookie_secure, samesite=settings.cookie_samesite, path="/")


@router.post("/login")
def login(body: LoginBody, request: Request, response: Response):
    ip = request.client.host if request.client else "unknown"
    recent = [x for x in attempts.get(ip, []) if x > time.time() - 900]
    attempts[ip] = recent
    if len(recent) >= 10:
        raise HTTPException(429, "Too many login attempts")
    employee = db.employees.find_one({"employee_id": body.employee_id.strip().upper()})
    if not employee or not employee.get("active") or not verify_password(body.password, employee.get("password_hash", "")):
        recent.append(time.time())
        db.audit_logs.insert_one({"action": "login_failed", "employee_id": body.employee_id[:32], "ip": ip, "created_at": datetime.now(timezone.utc)})
        raise HTTPException(401, "Invalid employee ID or password")
    now = datetime.now(timezone.utc)
    access, _, _ = issue_token(employee["employee_id"], employee["role"], "access", timedelta(minutes=settings.access_minutes))
    refresh, refresh_exp, refresh_digest = issue_token(employee["employee_id"], employee["role"], "refresh", timedelta(days=settings.refresh_days))
    refresh_claims = decode_token(refresh, "refresh")
    db.refresh_sessions.insert_one({"jti_hash": refresh_digest, "employee_id": employee["employee_id"], "expires_at": refresh_exp, "created_at": now})
    db.employees.update_one({"_id": employee["_id"]}, {"$set": {"last_login": now}, "$push": {"login_history": {"at": now, "ip": ip, "success": True}}})
    db.audit_logs.insert_one({"actor_id": str(employee["_id"]), "employee_id": employee["employee_id"], "action": "login", "ip": ip, "created_at": now})
    set_session(response, access, refresh, secrets.token_urlsafe(32))
    return {"employee_id": employee["employee_id"], "name": employee["name"], "role": employee["role"]}


@router.post("/refresh")
def refresh(request: Request, response: Response, _: None = Depends(require_csrf)):
    raw = request.cookies.get("tic_refresh", "")
    try:
        claims = decode_token(raw, "refresh")
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Refresh session expired")
    digest = hashlib.sha256(claims["jti"].encode()).hexdigest()
    old = db.refresh_sessions.find_one_and_delete({"jti_hash": digest})
    employee = db.employees.find_one({"employee_id": claims["sub"], "active": True})
    if not old or not employee:
        raise HTTPException(401, "Refresh session revoked")
    access, _, _ = issue_token(employee["employee_id"], employee["role"], "access", timedelta(minutes=settings.access_minutes))
    new_refresh, expires, new_digest = issue_token(employee["employee_id"], employee["role"], "refresh", timedelta(days=settings.refresh_days))
    db.refresh_sessions.insert_one({"jti_hash": new_digest, "employee_id": employee["employee_id"], "expires_at": expires, "created_at": datetime.now(timezone.utc)})
    set_session(response, access, new_refresh, secrets.token_urlsafe(32))
    return {"ok": True}


@router.post("/logout")
def logout(request: Request, response: Response, _: None = Depends(require_csrf)):
    raw = request.cookies.get("tic_refresh", "")
    try:
        claims = decode_token(raw, "refresh")
        db.refresh_sessions.delete_one({"jti_hash": hashlib.sha256(claims["jti"].encode()).hexdigest()})
    except jwt.InvalidTokenError:
        pass
    for name in ("tic_access", "tic_refresh", "tic_csrf"):
        response.delete_cookie(name, path="/" if name == "tic_csrf" else "/api/v1/staff")
    return {"ok": True}


@router.get("/me")
def me(staff: dict = Depends(current_staff)):
    return {k: v for k, v in staff.items() if k not in {"_id", "password_hash", "login_history"}}
