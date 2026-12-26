# TIC self-hosted API

This package is the self-hosted API foundation for the TIC staff system. Run it on the private Docker network with MongoDB; do not publish MongoDB's port.

## Configuration

Required: `MONGO_URL`, `MONGO_DATABASE`, and `JWT_SECRET` (or the legacy `SESSION_SECRET`). Set `CORS_ORIGINS` to exact trusted HTTPS origins. Storage paths should be mounted from persistent host storage. For road distance estimates, configure `ORS_API_KEY` on the backend host only; never put it in frontend `VITE_*` variables.

## First Super Admin

After MongoDB is healthy, run `python scripts/create_superadmin.py` inside the API container. Set `BOOTSTRAP_SUPERADMIN_ID`, `BOOTSTRAP_SUPERADMIN_NAME`, and `BOOTSTRAP_SUPERADMIN_EMAIL` first. Enter the password at the prompt; it is stored as an Argon2id hash.

## Routes currently available

- `GET /health`
- `POST /routes/preview` (estimated driving distance and duration, using HeiGIT openrouteservice)
- `POST /api/v1/staff/auth/login`, `refresh`, `logout`, `GET /api/v1/staff/auth/me`
- Employee create/list/read/update/status/password-reset routes under `/api/v1/staff/employees`
- Booking create/list/read/status/assign/internal-note routes under `/api/v1/bookings`
- Authenticated CRUD for the allowlisted operational resources under `/api/v1/{resource}`

Interactive API docs are available at `/docs` and `/redoc` on the private/self-hosted API origin.

## Security notes

Staff access uses Argon2id password hashes and short-lived signed access tokens in HttpOnly cookies. Refresh tokens are rotated and tracked in MongoDB with TTL expiry. Mutating staff routes require the `tic_csrf` cookie echoed in `X-CSRF-Token`. Keep the API behind HTTPS and Nginx, restrict CORS origins, and retain database and file backups outside the server.

The staff portal and additional finance, fleet, reporting, content, notification, monitoring, and backup workflows still need endpoint-specific implementation before this API is production complete.
