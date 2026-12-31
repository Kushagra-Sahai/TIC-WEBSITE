# Agent handoff: TIC Duty Slip Register integration

## Goal and route

The Flask and plain JavaScript app in this folder is integrated into the main TIC website at the same-origin path `/duty-slip/`. The main website adds this link directly below Staff Portal in its Company & Legal footer. The route is configured in the website's Docker Compose and Nginx setup; the duty slip service remains independently editable in this folder.

## Work completed

- Preserved the existing Flask app, plain JavaScript UI, JSON/MySQL storage choices, exports, backups, roles, and driver submission workflow.
- Added random 256-bit driver bearer tokens. New tokens are stored as SHA-256 hashes, expire by default after 90 days, can be rotated or revoked by staff, and lookup is rate limited. Legacy raw-token records are migrated to hashes; those links retain their previous no-expiry behavior until staff rotates or revokes them.
- Added short `/d/<token>` links and a POST token lookup so tokens are removed from the browser address bar and are not sent in a referrer. New guest messages use absolute links suitable for WhatsApp.
- Changed the driver capture flow to show each photo preview and Submit Photo / Retake actions before location resolution, watermarking, and upload. Opening and closing captures have separate state; failed uploads keep the image available for retry. Upload progress and capture IDs are included.
- GPS and reverse-geocoding failures no longer block photo submission. Geocoding is cached and throttled server-side.
- Added subpath-aware frontend URLs and Flask `X-Forwarded-Prefix` handling for `/duty-slip/` deployment.
- Updated owner UI with copy, WhatsApp, regenerate, and revoke link actions.
- Added the footer entry and website proxy/service configuration in the parent workspace.
- Restyled all Duty Slip pages to match the main website's navy/gold palette, Cormorant Garamond and Plus Jakarta Sans typography, softer page surfaces, and square card/button treatment. Added the shared responsive website navigation and matching four-column footer on owner, admin, user, login, and driver pages. Google Fonts are allowed by the Flask content security policy.
- Added staff-portal sidebar entries for Duty Slip Register, Records & Exports, Fleet & Drivers, Driver Submissions, and Duty Slip Users. Admin-only entries are hidden from employees and protected again by the Flask API.
- Replaced the staff portal's demo login with real username/password authentication against the Duty Slip Flask session. The portal verifies that same server session on load and logout clears it. Existing Duty Slip admin and employee accounts are the account source for the Staff Portal and Duty Slip Register. The user-management pages are embedded in the portal instead of opening a second login. This does not unify the separate MongoDB-backed FastAPI employee login.
- The local Vite server uses port 3000, so the local Flask proxy target is port 3001. Start Flask with `PORT=3001` and `TRUSTED_PROXY_HOPS=1`; the Docker service continues using container port 3000.
- The combined workspace has one authoritative root `requirements.txt` and one root `.env`/`.env.example`. Backend-specific requirements files are include-only compatibility shims. The old Duty Slip `backend/.env` was merged into the root `.env` and moved to `backend/.env.backup-before-unification`; do not use that backup as an active configuration file.
- The combined workspace has one authoritative root `requirements.txt` and one root `.env`/`.env.example`. Backend-specific requirements files are include-only compatibility shims. The old Duty Slip `backend/.env` was merged into the root `.env` and moved to `backend/.env.backup-before-unification`; do not use that backup as an active configuration file.
- Kept each app HTML/CSS/JS edit mirrored in `public/`, including the new `js/site-shell.js`.
- The original app's `frontend/` and deployment `public/` folders need to stay synchronized. `npm run sync-public` replaces `public/` wholesale; inspect its effect before running it because it can replace intentional files there.

## Files to start with

- `backend/app.py`: Flask endpoints, token handling, capture submission validation, URL prefix handling.
- `backend/database.py`: MySQL persistence and token-hash index.
- `frontend/js/driver.js`, `frontend/driver.html`: driver photo flow.
- `frontend/js/owner.js`: provider/car/driver selection, slip creation, and provider-aware WhatsApp handoff.
- `frontend/providers.html`, `frontend/js/providers.js`: admin provider, car, driver, history, and workbook module; keep mirrored under `public/`.
- `backend/app.py`, `backend/database.py`: provider/driver APIs, assignment validation, independent workbook sync, MySQL collections, and backup restore.
- `frontend/js/base.js`: app subpath URL helper.
- Parent `frontend/src/data/company.ts` and `frontend/src/components/layout/Footer.tsx`: footer item.
- Parent `docker-compose.yml`, `deploy/nginx/default.conf.template`, and `.env.example`: self-hosted route and config.

## Configuration and hosting notes

- Set `DUTY_SLIP_SECRET_KEY`, `DUTY_SLIP_ADMIN_USERNAME`, and `DUTY_SLIP_ADMIN_PASSWORD_HASH` in the parent website `.env` before starting Compose. `DUTY_SLIP_EMPLOYEE_PASSWORD_ENCRYPTION_KEY` is optional for new installs and needed only during migration of old reversible password values. Do not commit real secrets.
- `DOMAIN` must be set to the real website domain for the browser URL and TLS setup; the repository's `example.com` value is only a placeholder.
- The route currently targets the parent website's self-hosted Docker Compose/Nginx deployment. Vercel or another host needs an equivalent rewrite/proxy to the Flask service.
- Driver links expire after the configured `DRIVER_ACCESS_TOKEN_TTL_SECONDS` (default 7,776,000 seconds / 90 days). Regenerating invalidates the previous token.
- New links do not embed a recovery grant. Keep durable storage/backup configured so short links can find their slip after server restart or migration.

## Test and verification status

- Backend test additions cover hashed storage, short links, rotation, revoke, expiry, legacy migration, lookup rate limiting, and recovery behavior.
- Earlier Node `--check` passed for the app's changed frontend and public JavaScript files. Recheck parent staff portal TSX after this shared-login/sidebar integration; parent `node_modules` was not installed at last check.
- `docker compose config --quiet` passed with the merged root `.env`; Compose emitted only a local Docker config permission warning before the hash was quoted, and now validates without unresolved-variable warnings.
- Before the provider-management feature, `py -3.11 -m unittest discover -s backend\tests -v` passed all 48 tests. After the feature, the new isolated provider/driver/car/slip/workbook test passes, but the full older suite needs its direct slip fixtures updated to supply a provider and independent driver; it returned validation failures/errors for those old payloads.
- The parent website has no `node_modules`, so its production frontend build was not run.

## Provider module handoff

Read `docs/PROVIDER_MANAGEMENT.md` before changing provider behavior. It documents new JSON/MySQL storage, safe handling of unassigned legacy cars, provider-specific workbook paths/retries, and the manual rollout needed to link Amit Sahai by his genuine contact. Do not assign legacy cars to Amit or add sample production records.

## Security audit handoff

The parent workspace now contains `SECURITY_AUDIT.md`. It records two important boundaries for future work:

- The Staff Portal and Duty Slip Register share the Duty Slip Flask login, but FastAPI still has its separate MongoDB staff identity store and login endpoints. Do not call authentication unified across all modules until those stores have an explicit migration/bridge.
- Amit Sahai's authoritative production identity is not verified. The FastAPI bootstrap script now refuses occupied IDs and existing Amit records instead of guessing or creating a duplicate. Do not run it against production until a read-only account inventory has been reviewed.

The FastAPI suite could not run in this workspace because FastAPI and PyJWT are not installed in the available Python environments. Install project dependencies in an isolated development environment before claiming those tests pass.

## Existing work to preserve

This app folder contained user changes before integration work began, including edits to `README.md`, `backend/.env.example`, `backend/app.py`, `backend/database.py`, `backend/tests/test_app.py`, `frontend/js/driver.js`, and `public/js/driver.js`, plus a staged Ubuntu installer and untracked deployment docs. Review diffs before reverting or replacing any of those files.
