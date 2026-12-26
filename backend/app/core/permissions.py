ROLE_PERMISSIONS = {
    "super-admin": {"*"},
    "admin": {"bookings:*", "customers:*", "vehicles:*", "drivers:*", "trips:*", "fare_config:read", "enquiries:*", "quotations:*", "invoices:read", "packages:*", "destinations:*", "employees:create", "employees:read", "employees:update", "employees:deactivate", "employees:reset_password"},
    "booking-manager": {"bookings:*", "customers:read", "enquiries:*", "trips:*"},
    "accounts-manager": {"quotations:*", "invoices:*", "payments:*", "reports:read"},
    "fleet-manager": {"vehicles:*", "drivers:*", "trips:*"},
    "employee": {"bookings:assigned", "enquiries:assigned", "tasks:assigned"},
}


def allows(role: str, resource: str, action: str) -> bool:
    grants = ROLE_PERMISSIONS.get(role, set())
    return "*" in grants or f"{resource}:*" in grants or f"{resource}:{action}" in grants
