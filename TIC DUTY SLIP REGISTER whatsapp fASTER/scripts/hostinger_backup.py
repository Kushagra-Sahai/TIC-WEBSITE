"""Hostinger cron entry point for a verified Google Drive backup."""

from __future__ import annotations

import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT_ROOT))

from backend.app import upload_google_drive_backup  # noqa: E402


def main() -> int:
    result = upload_google_drive_backup()
    print(result.get("message", "Backup finished."))
    return 0 if result.get("ok") else 1


if __name__ == "__main__":
    raise SystemExit(main())
