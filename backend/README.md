# TIC self-hosted operations API

This FastAPI service runs beside MongoDB on TIC's server. MongoDB is only on the private Docker `data` network; the public entry point is Nginx. The API stores bookings, trips, driver assignments, fare settings, audit events, and timestamped GPS points in MongoDB. GPS points have a configurable TTL (`GPS_RETENTION_DAYS`, default 180 days).

## Map and route providers

- Leaflet renders the browser map, with OpenStreetMap attribution and tiles.
- The API uses OpenRouteService when `ORS_API_KEY` is set. The key is read only by the backend and is never compiled into Vite or returned to a browser.
- If ORS is missing, rejects a key, or is unavailable, the API tries the free OSRM road router. Both return road-network geometry; there is no straight-line fallback.
- Nominatim provides search and reverse geocoding. Requests are cached and limited to one request per second by this process. The website searches only after the user submits a search, not on each keystroke.
- Public OSM community services have fair-use limits and no availability promise. For sustained production traffic, run OSRM and Nominatim on TIC infrastructure and set `OSRM_BASE_URL` and `NOMINATIM_BASE_URL`. Keep `MAPS_USER_AGENT` identifiable and include TIC's contact details when deploying against public Nominatim.
- No HERE, Google Maps, Mapbox, billing account, paid map SDK, fabricated traffic, or simulated vehicle location is used.

## Environment

Install the shared Python dependencies from the workspace root with `pip install -r requirements.txt`. The backend's `requirements.txt` is a compatibility include, not a separate dependency list.

Copy the workspace-root `.env.example` to the workspace-root `.env` and set strong MongoDB and JWT secrets. `ORS_API_KEY` is optional; if used, create the free key and set it on the backend service only. With separate frontend and backend deployments, set `VITE_API_URL` to the API origin and set `ORS_API_KEY` on Render's backend service, not on the static frontend or in a `VITE_*` variable. `CORS_ORIGINS` must include the exact frontend origin. The cookie settings should be `secure` behind HTTPS.

## Maps and routing

- `GET /api/v1/maps/search?query=...&limit=5`
- `GET /api/v1/maps/geocode?query=...`
- `GET /api/v1/maps/reverse-geocode?latitude=...&longitude=...`
- `POST /api/v1/maps/route` with `{ "locations": [{"latitude": 25.3, "longitude": 83.0}], "alternatives": true }`
- `POST /api/v1/maps/route/alternatives` with the same coordinate body
- `POST /api/v1/maps/optimize` with ordered coordinates and optional `preserve_order`
- `POST /api/v1/maps/routes/preview` with pickup/destination address strings and optional `stops`

The route result includes distance, estimated duration, GeoJSON-order `[longitude, latitude]` geometry, and turn instructions. Travel times are estimates and do not include live traffic. ORS is preferred; OSRM provides actual drivable road geometry when ORS is not available.

## Bookings, dispatch, tracking, and fares

- Public website booking: `POST /enquiries/booking`. The API saves the booking and returns a reference plus a customer tracking token.
- Staff booking queue: `/api/v1/bookings`; staff mutations require the HttpOnly staff session plus the `tic_csrf` cookie echoed in `X-CSRF-Token`.
- Create/schedule a trip: `POST /api/v1/staff/trips`.
- Assign driver and vehicle: `POST /api/v1/staff/trips/{trip_id}/assign`. Overlapping driver or vehicle bookings are rejected; inactive resources are rejected. Booking enquiries cannot directly assign vehicles before a scheduled trip exists.
- Staff trip status: `PATCH /api/v1/staff/trips/{trip_id}/status`.
- Driver login/trips/status: `/api/v1/driver/auth/login`, `/api/v1/driver/trips`, and `/api/v1/driver/trips/{trip_id}/status`.
- Driver GPS: `POST /api/v1/driver/location`. The API verifies the driver's active trip and vehicle, validates current coordinates and timestamps, enforces a three-second minimum interval, stores each point separately, and broadcasts it to authorized trip sockets.
- Live trip socket: `wss://<api-host>/ws/trips/{trip_id}`. Staff and driver sessions are authenticated from secure cookies. A customer can subscribe only with the tracking token returned for that booking.
- Staff operations map: `/api/v1/staff/map/active-trips`, `/vehicles`, `/drivers`, `/upcoming-trips`, `/trip/{id}`, and `/route-history/{id}` under `/api/v1/staff/map`.
- Fare settings: super admin writes `/api/v1/staff/fares/config`; `/api/v1/fares/estimate` returns a clearly marked estimate. It never treats a routing estimate as the final charge.

## Security and scaling notes

Staff and driver sessions use short-lived signed HttpOnly cookies. Staff write requests require CSRF validation. GPS updates are accepted only from an authenticated driver assigned to an active trip; exact locations are available only to the assigned driver, authorized staff, and the booking's customer tracking token. Tracking stops when a trip is completed or cancelled.

WebSocket fan-out currently uses in-process connections. Run one API worker for the current Docker configuration. If the API is scaled to multiple worker processes or servers, add a shared pub/sub broker before scaling so all subscribers receive location updates. Keep MongoDB unexposed, keep Nginx in front of the API, and back up the Mongo volume and `/srv/tic/storage` to a separate physical device.

## First super admin

After MongoDB is healthy, run `python scripts/create_superadmin.py` inside the API container. Configure `BOOTSTRAP_SUPERADMIN_ID`, `BOOTSTRAP_SUPERADMIN_NAME`, and `BOOTSTRAP_SUPERADMIN_EMAIL` first. Enter the password at the prompt; the API stores an Argon2id hash.

Interactive API docs are available at `/docs` on a private or administrator-restricted API origin.
