from app.core.permissions import allows
from app.core.security import hash_password, verify_password
from app.routers.employees import protect_superadmin
from fastapi import HTTPException
import pytest


def test_argon2_password_hash_round_trip():
    encoded = hash_password("a-long-test-password")
    assert encoded.startswith("$argon2")
    assert verify_password("a-long-test-password", encoded)
    assert not verify_password("wrong-password", encoded)


def test_role_permission_boundaries():
    assert allows("super-admin", "audit_logs", "read")
    assert allows("booking-manager", "bookings", "update")
    assert not allows("employee", "invoices", "read")


def test_ordinary_admin_cannot_change_primary_superadmin():
    with pytest.raises(HTTPException) as error:
        protect_superadmin({"role": "super-admin"}, {"role": "admin"})
    assert error.value.status_code == 403


def test_superadmin_can_manage_superadmin_identity():
    protect_superadmin({"role": "super-admin"}, {"role": "super-admin"})
