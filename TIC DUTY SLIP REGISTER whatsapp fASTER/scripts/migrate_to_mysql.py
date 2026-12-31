"""Import legacy TIC JSON records into the configured MySQL/MariaDB database."""

from __future__ import annotations

import os
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = PROJECT_ROOT / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from database import MySQLStorage  # noqa: E402


def main() -> int:
    data_dir = Path(os.environ.get("TIC_DATA_DIR") or BACKEND_DIR / "data").resolve()
    # The legacy application already includes a dependency-free XLSX reader.
    # Run its recovery step first so monthly Excel-only history is included in
    # the JSON import instead of silently being left behind.
    original_backend = os.environ.get("TIC_STORAGE_BACKEND")
    original_drive = os.environ.get("GOOGLE_DRIVE_BACKUP_ENABLED")
    os.environ["TIC_STORAGE_BACKEND"] = "json"
    os.environ["GOOGLE_DRIVE_BACKUP_ENABLED"] = "false"
    import app as legacy_app  # noqa: E402

    legacy_app.restore_json_cache_from_monthly_excels()
    if original_backend is None:
        os.environ.pop("TIC_STORAGE_BACKEND", None)
    else:
        os.environ["TIC_STORAGE_BACKEND"] = original_backend
    if original_drive is None:
        os.environ.pop("GOOGLE_DRIVE_BACKUP_ENABLED", None)
    else:
        os.environ["GOOGLE_DRIVE_BACKUP_ENABLED"] = original_drive

    storage = MySQLStorage.from_environment()
    storage.initialize_schema()
    imported = storage.migrate_legacy_json(data_dir)
    print("MySQL schema is ready. Imported legacy records:")
    for name, count in imported.items():
        print(f"- {name}: {count}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
