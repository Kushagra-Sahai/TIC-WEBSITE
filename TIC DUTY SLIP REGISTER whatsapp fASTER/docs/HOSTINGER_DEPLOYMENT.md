# Hostinger Production Deployment

> **Plan requirement: VPS.** Hostinger does not support Python on its Web
> (shared) or Cloud plans — those have no root access. KVM 1 is sufficient for
> this app. See [Web process](#4-web-process--vps-only).

## Architecture

Records are stored **locally on Hostinger's own disk** as files, using the
default `json` storage backend. A dedicated storage folder outside the deployed
code holds everything that must survive a deployment:

```text
/home/<account>/tic-storage/          <- persistent, never replaced by a deploy
  data/
    cars.json  employees.json  slips.json  submissions.json
    travel_info_center_records.xlsx  fleet_records.xlsx  employee_records.xlsx
    <year>/<Month>/…_<YYYY-MM>.xlsx   monthly ledgers
    deleted-records/<slip-number>/    archived slips awaiting permanent deletion
  uploads/
    image/<YYYY-MM>/<slip-number>/    driver dashboard photos

/home/<account>/domains/<site>/       <- the code; replaced on every deploy
```

**Keeping these separate is the whole point.** Hostinger replaces the release
directory when you deploy. Anything stored inside it — duty slips, monthly Excel
files, driver photos — is erased. This is the same failure that lost data on
Vercel, where `/tmp` was wiped on every restart.

MySQL is supported but not required; see [Optional: moving to MySQL](#optional-moving-to-mysql).

## 1. Create the storage folder

On the Hostinger server, from the project directory:

```bash
python scripts/hostinger_setup_storage.py
```

It creates `~/tic-storage/{data,uploads}`, restricts the folder to your user
(duty slips contain guest names, phone numbers, and GPS traces), verifies the
application can write to it, and prints the environment variables to set. It is
safe to re-run and never overwrites existing files.

To choose a different location, or to carry over records that are currently
inside the code folder:

```bash
python scripts/hostinger_setup_storage.py --root /home/<account>/tic-storage
python scripts/hostinger_setup_storage.py --copy-existing
```

The script refuses a path inside the application folder rather than letting you
configure something a deployment would erase.

## 2. Set environment variables

In the Hostinger panel under **Python App → Environment variables**:

```text
TIC_STORAGE_BACKEND=json
TIC_DATA_DIR=/home/<account>/tic-storage/data
TIC_UPLOADS_DIR=/home/<account>/tic-storage/uploads

SECRET_KEY=<long random value, never change it>
EMPLOYEE_PASSWORD_ENCRYPTION_KEY=<separate long random value>
ADMIN_USERNAME=<owner login>
ADMIN_PASSWORD_HASH=<Werkzeug password hash>
DISABLE_BOOTSTRAP_ADMIN=true
SESSION_COOKIE_SECURE=true
PUBLIC_BASE_URL=https://your-domain.example
SESSION_LIFETIME_DAYS=30
```

Two of these cause confusing failures if you get them wrong:

- **`SECRET_KEY` must be stable.** If it changes, every signed-in user is
  logged out. A value that regenerates per restart was why staff kept landing
  back on the login page.
- **`EMPLOYEE_PASSWORD_ENCRYPTION_KEY` must be stable.** If it changes, existing
  user passwords can no longer be revealed in the admin UI, though login still
  works from the stored hash.

Keep the `GOOGLE_DRIVE_*` variables if you want off-site backups. On Hostinger
they are a genuine backup rather than the only copy of your data.

## 3. Verify before sending traffic

```bash
python scripts/hostinger_preflight.py
```

This fails loudly if storage is inside the release folder, if the folder is not
writable by the application user, if `SESSION_COOKIE_SECURE` is not `true`, or
if the secrets above are missing. Expected output:

```text
Hostinger preflight passed
Storage backend: json
Persistent data: /home/<account>/tic-storage/data
Persistent uploads: /home/<account>/tic-storage/uploads
Records: {'cars': 0, 'employees': 0, 'slips': 0, 'submissions': 0}
```

The application also logs a warning at startup if it detects storage inside the
release folder, so a misconfiguration is visible even if preflight is skipped.

## 4. Web process — VPS only

**A Hostinger VPS plan is required.** Python is not available on Hostinger's
Web (shared) or Cloud plans, because installing it needs root access and those
plans do not grant it. Flask is
["supported exclusively on VPS Hosting"](https://www.hostinger.com/support/9791148-is-flask-supported-at-hostinger).
There is no shared-hosting or "Python App" route on Hostinger for this app.

Run gunicorn under systemd, behind Nginx as a reverse proxy. The `Procfile`
holds the same command for reference. Never run Flask's development server in
production.

```ini
# /etc/systemd/system/tic.service
[Unit]
Description=Travel Info Center duty slip register
After=network.target

[Service]
User=tic
WorkingDirectory=/home/tic/app
EnvironmentFile=/home/tic/tic.env
ExecStart=/home/tic/app/.venv/bin/gunicorn \
  --workers 1 --threads 8 --timeout 60 \
  --bind 127.0.0.1:3000 backend.wsgi:application
Restart=always

[Install]
WantedBy=multi-user.target
```

`passenger_wsgi.py` is kept only for other cPanel-style hosts that do offer a
Python App interface; Hostinger does not use it.

Concurrent writes are safe either way. Storage access takes an operating system
lock on a shared file, so multiple workers cannot overwrite each other.

Concurrent writes are safe on either path. Storage access takes an operating
system lock on a shared file, so multiple Passenger processes or gunicorn
workers cannot overwrite each other's records. Without it, concurrent saves
lose records and can return a 500 to staff mid-save.

## 5. Backups

`scripts/hostinger_backup.py` uploads a verified Google Drive backup and works
with file storage unchanged. For a daily 02:15 backup:

```text
15 2 * * * /path/to/python /path/to/project/scripts/hostinger_backup.py >> /home/<account>/tic-storage/backup.log 2>&1
```

Because the storage folder is a plain directory, a local copy is also just:

```bash
tar -czf ~/tic-backup-$(date +%F).tar.gz -C ~/tic-storage .
```

Recommended retention: daily for 30 days, monthly for 12 months. Test a restore
into a separate folder before relying on it.

## Optional: moving to MySQL

File storage is sufficient for a single application server. Consider MySQL if
you need several application servers, or reporting queries against live data.

```text
TIC_STORAGE_BACKEND=mysql
DATABASE_URL=mysql://USER:PASSWORD@HOST:3306/DATABASE
```

Hostinger may instead supply `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`,
`MYSQL_PASSWORD`, and `MYSQL_DATABASE`.

Do not set `TIC_STORAGE_BACKEND=mysql` before the database is reachable — the
application refuses to start if it cannot connect. Import existing records once
with `python scripts/migrate_to_mysql.py`; it is idempotent and records
completion in `schema_metadata`. `TIC_DATA_DIR` and `TIC_UPLOADS_DIR` are still
required in this mode for Excel ledgers and driver images.
