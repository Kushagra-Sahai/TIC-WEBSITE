from app.core.permissions import allows
from app.core.security import hash_password, verify_password


def test_argon2_password_hash_round_trip():
    encoded = hash_password("a-long-test-password")
    assert encoded.startswith("$argon2")
    assert verify_password("a-long-test-password", encoded)
    assert not verify_password("wrong-password", encoded)


def test_role_permission_boundaries():
    assert allows("super-admin", "audit_logs", "read")
    assert allows("booking-manager", "bookings", "update")
    assert not allows("employee", "invoices", "read")
