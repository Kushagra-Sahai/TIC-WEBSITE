import hmac
from fastapi import Header, HTTPException, Request
import jwt
from .core.security import decode_token
from .database import db


def current_staff(request: Request) -> dict:
    token = request.cookies.get("tic_access")
    if not token:
        raise HTTPException(401, "Authentication required")
    try:
        claims = decode_token(token, "access")
    except (jwt.InvalidTokenError, RuntimeError):
        raise HTTPException(401, "Session expired")
    employee = db.employees.find_one({"employee_id": claims["sub"], "active": True}, {"password_hash": 0})
    if not employee:
        raise HTTPException(401, "Account is inactive")
    return employee


def current_driver(request: Request) -> dict:
    token = request.cookies.get("tic_driver_access")
    auth = request.headers.get("Authorization", "")
    if not token and auth.startswith("Bearer "):
        token = auth[7:]
    if not token:
        raise HTTPException(401, "Driver authentication required")
    try:
        claims = decode_token(token, "driver-access")
    except (jwt.InvalidTokenError, RuntimeError):
        raise HTTPException(401, "Driver session expired")
    driver = db.drivers.find_one({"driver_id": claims["sub"], "active": {"$ne": False}}, {"password_hash": 0})
    if not driver:
        raise HTTPException(401, "Driver account is inactive")
    return driver


def require_csrf(request: Request, x_csrf_token: str | None = Header(default=None)) -> None:
    cookie_token = request.cookies.get("tic_csrf", "")
    if not cookie_token or not x_csrf_token or not hmac.compare_digest(cookie_token, x_csrf_token):
        raise HTTPException(403, "CSRF validation failed")
