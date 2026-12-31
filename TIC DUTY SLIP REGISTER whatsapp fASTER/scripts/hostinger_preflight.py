"""Fail-fast Hostinger deployment checks for storage and configuration.

Run this after setting the environment variables and before sending real
traffic to the site:

    python scripts/hostinger_preflight.py

Supports both storage backends. "json" keeps records as files in
TIC_DATA_DIR and is the default; "mysql" additionally verifies the database.
"""

from __future__ import annotations

import os
import sys
import tempfile
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = PROJECT_ROOT / "backend"
sys.path.insert(0, str(BACKEND_DIR))

COLLECTIONS = ("cars", "employees", "slips", "submissions")


def storage_backend() -> str:
    return (os.environ.get("TIC_STORAGE_BACKEND") or "json").strip().lower()


def persistent_path(name: str) -> Path:
    value = (os.environ.get(name) or "").strip()
    if not value:
        raise RuntimeError(f"{name} must point to Hostinger persistent storage.")

    path = Path(value).expanduser().resolve()
    if path.is_relative_to(PROJECT_ROOT):
        raise RuntimeError(
            f"{name} ({path}) is inside the application folder. Hostinger replaces "
            "that folder on every deployment, which would erase live duty slips and "
            "images. Point it outside the release directory."
        )

    path.mkdir(parents=True, exist_ok=True)
    try:
        with tempfile.NamedTemporaryFile(dir=path, prefix=".tic-preflight-", delete=True) as probe:
            probe.write(b"ok")
            probe.flush()
    except OSError as exc:
        raise RuntimeError(f"{name} ({path}) is not writable by the application user: {exc}") from exc
    return path


def check_json_storage(data_dir: Path) -> dict[str, int]:
    """Confirm the file store is readable and that writes serialize correctly."""
    import json

    counts: dict[str, int] = {}
    for name in COLLECTIONS:
        target = data_dir / f"{name}.json"
        if not target.exists():
            counts[name] = 0
            continue
        try:
            payload = json.loads(target.read_text(encoding="utf-8") or "[]")
        except json.JSONDecodeError as exc:
            raise RuntimeError(f"{target} contains invalid JSON: {exc}") from exc
        if not isinstance(payload, list):
            raise RuntimeError(f"{target} must contain a JSON array.")
        counts[name] = len(payload)

    os.environ.setdefault("TIC_DATA_DIR", str(data_dir))
    from app import data_lock  # noqa: E402  (import after TIC_DATA_DIR is known)

    with data_lock():
        pass
    return counts


def check_mysql_storage() -> dict[str, int]:
    from database import MySQLStorage  # noqa: E402

    storage = MySQLStorage.from_environment()
    storage.initialize_schema()
    return {name: len(storage.read_collection(name)) for name in COLLECTIONS}


def main() -> int:
    backend = storage_backend()
    if backend not in {"json", "mysql"}:
        raise RuntimeError(f'TIC_STORAGE_BACKEND must be "json" or "mysql", not "{backend}".')
    if (os.environ.get("SESSION_COOKIE_SECURE") or "").lower() != "true":
        raise RuntimeError("SESSION_COOKIE_SECURE must be true for the HTTPS production site.")
    for required in ("SECRET_KEY", "EMPLOYEE_PASSWORD_ENCRYPTION_KEY"):
        if not (os.environ.get(required) or "").strip():
            raise RuntimeError(
                f"{required} must be set. Without a stable value every restart signs "
                "all staff out and makes stored passwords unreadable."
            )

    data_dir = persistent_path("TIC_DATA_DIR")
    uploads_dir = persistent_path("TIC_UPLOADS_DIR")
    counts = check_json_storage(data_dir) if backend == "json" else check_mysql_storage()

    print("Hostinger preflight passed")
    print(f"Storage backend: {backend}")
    print(f"Persistent data: {data_dir}")
    print(f"Persistent uploads: {uploads_dir}")
    print(f"Records: {counts}")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except RuntimeError as exc:
        print(f"Hostinger preflight failed: {exc}", file=sys.stderr)
        raise SystemExit(1)
    except ImportError as exc:  # MySQL driver missing when backend=mysql
        print(f"Hostinger preflight failed: {exc}", file=sys.stderr)
        raise SystemExit(1)
