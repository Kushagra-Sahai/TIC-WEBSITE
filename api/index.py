from __future__ import annotations

import os
import sys
from pathlib import Path


ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))
BACKEND_DIR = ROOT_DIR / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# Vercel's deployed bundle is read-only. Keep runtime files in /tmp even if a
# local .env value such as ./data was copied into the Vercel dashboard.
for name, fallback in (
    ("TIC_DATA_DIR", "/tmp/tic-duty-slip-data"),
    ("TIC_UPLOADS_DIR", "/tmp/tic-duty-slip-uploads"),
):
    configured = Path(os.environ.get(name, ""))
    if not str(configured) or not configured.is_absolute() or not str(configured).startswith("/tmp/"):
        os.environ[name] = fallback
os.environ.setdefault("SESSION_COOKIE_SECURE", "true")

from backend.app.main import app  # noqa: E402
