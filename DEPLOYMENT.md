# TIC self-hosted deployment

## Render static site with the Vercel API

The React site is served by the Render Static Site. The Vercel project uses the
repository root and explicitly loads `backend.app.main:app`; that FastAPI app
mounts the Flask Duty Slip Register at `/duty-slip/`.

In Render **Settings → Redirects/Rewrites**, keep these rules in this order:

| Source | Destination | Action |
| --- | --- | --- |
| `/duty-slip` | `https://tic-website-sage.vercel.app/duty-slip/` | Rewrite |
| `/duty-slip/*` | `https://tic-website-sage.vercel.app/duty-slip/*` | Rewrite |
| `/*` | `/index.html` | Rewrite |

The catch-all must be last. Remove the old `/d/*`, `/api/*`, `/js/*`, `/css/*`,
and `/assets/*` rules: Duty Slip links and assets are prefixed with
`/duty-slip/`, and the single matching rule above forwards them. Website API
calls use `VITE_API_URL` directly.

The Vercel project must deploy from the repository root so it sees the root
`vercel.json`, `pyproject.toml`, and both backend folders. Set the Render build
variable `VITE_API_URL` to `https://tic-website-sage.vercel.app`.
In Vercel, set `CORS_ORIGINS` to the Render site origin
(`https://tic-website-86gk.onrender.com`; include any custom site origin as a
comma-separated value too).

Vercel functions have temporary local storage. Configure the Duty Slip app to
use its MySQL backend (`TIC_STORAGE_BACKEND=mysql` plus `DATABASE_URL` or the
`MYSQL_*` connection variables) before using it for live records. A JSON store
under `/tmp` is only temporary and is not durable across Vercel instances.
The main FastAPI business routes also require a reachable external `MONGO_URL`
in Vercel; the Docker-only hostname `mongo` is not reachable from Vercel. Vercel
does not run Mongo index setup during function startup, so provision indexes
separately before relying on those Mongo-backed routes.

This stack serves the existing React site through Nginx and stores enquiries in MongoDB and uploaded files in a Docker volume on the host. It does not use cloud database or file storage. MongoDB is only on an internal Docker network and has no published host port.

## Prerequisites and secrets

Use a Linux server with Docker Compose v2. Point `example.com`, `www.example.com`, and `api.example.com` A/AAAA records at the server. Enable DNSSEC at the authoritative DNS provider, publish CAA records for the certificate authority you use, and disable DNS zone transfers to untrusted hosts. Permit inbound TCP 80 and 443 only; keep SSH restricted to trusted administrator addresses or a VPN. Do not create public DNS records for MongoDB.

Copy the workspace-root `.env.example` to the workspace-root `.env`, set `DOMAIN`, and replace the secret placeholders. This single environment file configures both the FastAPI and Duty Slip services; Duty Slip values use the `DUTY_SLIP_` prefix. Generate long random secrets with `openssl rand -hex 32`. Create a Werkzeug password hash for `DUTY_SLIP_ADMIN_PASSWORD_HASH` with `python -c "from werkzeug.security import generate_password_hash; print(generate_password_hash(input('Password: ')))"`. Keep `.env` owner-readable only and out of version control. MongoDB creates a separate application user limited to read/write access on the TIC database; only the backup and Mongo health-check containers use the root credential.

The FastAPI super-admin is provisioned interactively with `python scripts/create_superadmin.py`. Review the existing employee inventory first; the script refuses an occupied ID or existing Amit Sahai record so it cannot silently create a duplicate. Keep account credentials unique and use VPN access controls at the firewall when practical.

## Certificates and startup

Place a valid certificate covering the apex, `www`, and `api` names at `deploy/certs/fullchain.pem` and its private key at `deploy/certs/privkey.pem`, readable by the Nginx container. Obtain and renew certificates using the certificate authority and process approved for the server; schedule renewal before expiry and reload Nginx after certificate replacement. Nginx redirects HTTP to HTTPS. Since Nginx expects certificates at startup, install the first certificate before starting the stack.

Start with `docker compose up -d --build`. Check `docker compose ps` and `docker compose logs --tail=100 nginx api mongo backup`. The public health endpoint is `https://api.example.com/health`. App and proxy logs go to Docker logs; MongoDB health checks ping the database. Configure host monitoring to alert on filesystem usage, container health/restarts, and age of the newest backup directory. Configure Docker log rotation in the host daemon settings.

## Data and backups

MongoDB data is in the `tic_mongo` volume and uploaded files in `tic_uploads`; neither is exposed on a public port. The backup container writes a compressed Mongo archive and uploaded-file archive each day to `BACKUP_DIR`, keeping 30 days locally. Set `BACKUP_DIR` to a mounted host disk with enough capacity. Monitor the backup container logs and alert if the newest complete backup is older than 26 hours.

Copy completed backup directories to a separate physical device on a regular schedule and disconnect or otherwise protect that copy from server compromise. Local backups on the same server are not a substitute for that copy.

Restore procedure (stop the API first, then use the selected backup directory mounted read-only at `/restore`):

```sh
docker compose stop api
docker compose run --rm -v "$PWD/20261226T000000Z:/restore:ro" mongo sh -c 'mongorestore --host mongo --drop --username "$MONGO_INITDB_ROOT_USERNAME" --password "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --archive=/restore/mongodb.archive.gz --gzip'
docker compose run --rm --no-deps -v "$PWD/20261226T000000Z:/restore:ro" api sh -c 'tar -xzf /restore/uploads.tar.gz -C /data/uploads'
docker compose up -d api
```

Replace the example directory with the absolute path to the chosen backup folder. Schedule and record a restore drill, including verification that a known enquiry and uploaded file can be read afterward.

## Availability and internet outages

All application data is written to local MongoDB and the local upload volume. A temporary WAN outage therefore does not erase or interrupt already stored records; remote customers cannot reach the server while its internet link is down. Docker restart policies and health checks restart failed services when the host and Docker daemon remain available. Backups and logs are local-first. Keep an offline physical backup copy as described above.

## Admin API and uploads

The protected dashboard is at `https://www.example.com/admin/`. Admin API routes are proxied internally: POST `/admin/login`, POST `/admin/logout`, GET `/admin/me`, GET `/admin/enquiries`, and GET `/admin/audit`. Enquiry reads are available to `admin`, `manager`, and `viewer`; audit reads require `admin`. The login endpoint has Nginx rate limiting.

POST files as multipart field `file` to `/uploads`. JPEG, PNG, WebP, and PDF are accepted up to `MAX_UPLOAD_BYTES` and stored in the local upload volume under generated names. The endpoint returns an opaque file id; do not expose the upload volume directly through Nginx.

## Operational limitations to address before production

- Replace placeholder company details and sample catalogue content before launch.
- The backup loop is a simple daily local backup. Arrange the separate physical copy, alerting, and restore drill at the host level.
- The API login limiter has an in-process fallback; Nginx provides the shared edge rate limit for the single-server deployment. If scaling API replicas, move login throttling to a shared local service.
- Restrict SSH and admin access with host firewall rules and preferably a VPN allowlist. Only ports 80/443 are published by Compose; MongoDB is never published.
