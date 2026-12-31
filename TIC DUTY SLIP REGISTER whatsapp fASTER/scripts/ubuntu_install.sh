#!/usr/bin/env bash
# One-time setup of TIC Duty Slip Register on Ubuntu Server.
#
#   sudo git clone https://github.com/Kushagra-Sahai/tic-duty-slip-register.git /opt/tic/app
#   sudo bash /opt/tic/app/scripts/ubuntu_install.sh
#
# Safe to run again: it never overwrites an existing backend/.env or any data.
set -euo pipefail

APP=/opt/tic/app
VENV=/opt/tic/venv
STORAGE=/opt/tic/storage
ENV_FILE=$APP/backend/.env

if [ "$(id -u)" -ne 0 ]; then
  echo "Run this with sudo:  sudo bash $0" >&2
  exit 1
fi
if [ ! -f "$APP/backend/app.py" ]; then
  echo "Code not found in $APP. Clone it there first (see the top of this file)." >&2
  exit 1
fi

echo "==> Time zone and packages"
timedatectl set-timezone Asia/Kolkata
apt-get update
apt-get install -y python3 python3-venv git curl

echo "==> Service user and storage folders"
id tic >/dev/null 2>&1 || useradd --system --home /opt/tic --shell /usr/sbin/nologin tic
mkdir -p "$STORAGE/data" "$STORAGE/uploads"
git config --system --add safe.directory "$APP"

echo "==> Python environment"
[ -d "$VENV" ] || python3 -m venv "$VENV"
"$VENV/bin/pip" install --upgrade pip
"$VENV/bin/pip" install -r "$APP/requirements.txt"

if [ -f "$ENV_FILE" ]; then
  echo "==> $ENV_FILE already exists, leaving it unchanged"
else
  echo "==> Settings"
  read -rp "Web address drivers will open (e.g. https://tic.yourdomain.com): " PUBLIC_URL
  read -rp "Admin username [admin]: " ADMIN_USER
  ADMIN_USER=${ADMIN_USER:-admin}
  while true; do
    read -rsp "Admin password: " P1; echo
    read -rsp "Type it again: " P2; echo
    [ -n "$P1" ] && [ "$P1" = "$P2" ] && break
    echo "Passwords were empty or did not match, try again."
  done

  cp "$APP/backend/.env.example" "$ENV_FILE"
  # Python edits the file so the password hash's $ and : characters are never
  # touched by the shell or sed.
  TIC_PW="$P1" TIC_URL="$PUBLIC_URL" TIC_USER="$ADMIN_USER" TIC_ENV="$ENV_FILE" TIC_STORAGE="$STORAGE" \
  "$VENV/bin/python" - <<'PY'
import os, re, secrets
from werkzeug.security import generate_password_hash

values = {
    "TIC_DATA_DIR": os.environ["TIC_STORAGE"] + "/data",
    "TIC_UPLOADS_DIR": os.environ["TIC_STORAGE"] + "/uploads",
    "TIC_STORAGE_BACKEND": "json",
    "PUBLIC_BASE_URL": os.environ["TIC_URL"].strip().rstrip("/"),
    "SECRET_KEY": secrets.token_urlsafe(48),
    "EMPLOYEE_PASSWORD_ENCRYPTION_KEY": secrets.token_urlsafe(48),
    "ADMIN_USERNAME": os.environ["TIC_USER"].strip(),
    "ADMIN_PASSWORD_HASH": generate_password_hash(os.environ["TIC_PW"]),
    "DISABLE_BOOTSTRAP_ADMIN": "true",
    "SESSION_COOKIE_SECURE": "true",
    "TRUSTED_PROXY_HOPS": "1",
    "DRIVER_RECOVERY_GRANT_ENABLED": "false",
}
path = os.environ["TIC_ENV"]
text = open(path, encoding="utf-8").read()
for key, value in values.items():
    line = f"{key}={value}"
    pattern = re.compile(rf"^{key}=.*$", re.M)
    if pattern.search(text):
        text = pattern.sub(lambda _m: line, text, count=1)
    else:
        text += f"\n{line}\n"
open(path, "w", encoding="utf-8").write(text)
PY
  unset P1 P2
fi

chown -R tic:tic /opt/tic
chmod 600 "$ENV_FILE"

echo "==> systemd service"
cat > /etc/systemd/system/tic.service <<EOF
[Unit]
Description=TIC Duty Slip Register
After=network-online.target
Wants=network-online.target

[Service]
User=tic
Group=tic
WorkingDirectory=$APP
ExecStart=$VENV/bin/gunicorn --workers 1 --threads 8 --timeout 60 --bind 127.0.0.1:3000 backend.wsgi:application
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable tic
systemctl restart tic

echo "==> Firewall (SSH only; the Cloudflare tunnel needs no open port)"
ufw allow OpenSSH >/dev/null
ufw --force enable >/dev/null

echo "==> Health check"
for _ in $(seq 1 15); do
  if curl -fsS http://127.0.0.1:3000/api/health; then
    echo
    echo "DONE. The app is running. Next: Cloudflare Tunnel (STEP 6 in the guide)."
    exit 0
  fi
  sleep 1
done
echo "The app did not answer. See the error with:  sudo journalctl -u tic -n 50 --no-pager" >&2
exit 1
