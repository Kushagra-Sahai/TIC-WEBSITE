# Ubuntu Server Deployment

gunicorn runs the app on `127.0.0.1:3000`, nginx serves it over HTTPS, and
systemd keeps it running. Paths below assume the code lives in
`/opt/tic/app` and data in `/opt/tic/storage`; adjust to taste.

## Why HTTPS is not optional

Phone browsers only allow the camera and GPS on `https://` pages. Over plain
`http://` the driver page cannot capture the dashboard photo or the location.
Drivers are on the road, so the server also has to be reachable from the
internet (a domain pointing at it, or a tunnel such as Cloudflare Tunnel), not
only from the office network.

## 1. Packages and user

```bash
sudo apt update
sudo apt install -y python3 python3-venv nginx certbot python3-certbot-nginx
sudo useradd --system --home /opt/tic --shell /usr/sbin/nologin tic
sudo mkdir -p /opt/tic/app /opt/tic/storage/data /opt/tic/storage/uploads
```

Copy the project into `/opt/tic/app`, then:

```bash
cd /opt/tic/app
sudo python3 -m venv /opt/tic/venv
sudo /opt/tic/venv/bin/pip install -r requirements.txt
sudo chown -R tic:tic /opt/tic
```

## 2. Configuration

```bash
sudo -u tic cp backend/.env.example .env
sudo chmod 600 .env
```

This standalone install keeps its only active environment file at the project root as `.env`. Set at least these values there:

```text
TIC_DATA_DIR=/opt/tic/storage/data
TIC_UPLOADS_DIR=/opt/tic/storage/uploads
TIC_STORAGE_BACKEND=json
SECRET_KEY=<output of: python3 -c "import secrets; print(secrets.token_urlsafe(48))">
EMPLOYEE_PASSWORD_ENCRYPTION_KEY=<a second, different value from the same command>
ADMIN_USERNAME=admin
ADMIN_PASSWORD_HASH=<see below>
DISABLE_BOOTSTRAP_ADMIN=true
SESSION_COOKIE_SECURE=true
TRUSTED_PROXY_HOPS=1
DRIVER_RECOVERY_GRANT_ENABLED=false
PUBLIC_BASE_URL=https://your-domain.example
```

Generate the admin password hash:

```bash
/opt/tic/venv/bin/python -c "from werkzeug.security import generate_password_hash as h; print(h(input('Password: ')))"
```

Keep the storage folder outside `/opt/tic/app`, so replacing the code never
touches duty slips or photos. Keep `SECRET_KEY` stable: changing it signs
everyone out.

## 3. systemd service

`/etc/systemd/system/tic.service`:

```ini
[Unit]
Description=TIC Duty Slip Register
After=network.target

[Service]
User=tic
Group=tic
WorkingDirectory=/opt/tic/app
ExecStart=/opt/tic/venv/bin/gunicorn --workers 1 --threads 8 --timeout 60 --bind 127.0.0.1:3000 backend.wsgi:application
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Keep `--workers 1`: the login lockout and the delayed Excel/backup timers live
in memory and are per process. Eight threads are plenty for one office.

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now tic
sudo journalctl -u tic -f      # logs
```

## 4. nginx and HTTPS

`/etc/nginx/sites-available/tic`:

```nginx
server {
    listen 80;
    server_name your-domain.example;

    client_max_body_size 25m;   # app allows 20 MB uploads

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        proxy_read_timeout 90s;
    }
}
```

`X-Forwarded-For $remote_addr` replaces whatever the client sent, which is what
makes `TRUSTED_PROXY_HOPS=1` safe.

```bash
sudo ln -s /etc/nginx/sites-available/tic /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d your-domain.example
```

## 5. Firewall

Only nginx should face the network; port 3000 stays private.

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

## 6. Check it

```bash
curl -s https://your-domain.example/api/health
```

Then sign in, create a slip, and open the driver link on a phone to confirm
the camera and GPS prompts appear.

## Updating

Replace the files in `/opt/tic/app` (leave `.env` in place), reinstall
requirements if they changed, and `sudo systemctl restart tic`. Data in
`/opt/tic/storage` is untouched.

## Backups

Enable the Google Drive backup in `.env` (see the README), or at minimum copy
`/opt/tic/storage` off the machine on a schedule, for example a nightly
`tar czf` from cron.
