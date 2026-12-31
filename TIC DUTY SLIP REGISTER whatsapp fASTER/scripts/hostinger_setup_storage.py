"""Create the persistent storage folder for a Hostinger deployment.

Duty slips, Excel ledgers, and driver images must live OUTSIDE the deployed
code folder. Hostinger replaces the release directory on every deployment, so
anything kept inside it is erased. This script creates that folder, checks the
application can actually write to it, and prints the environment variables to
paste into the Hostinger panel.

    python scripts/hostinger_setup_storage.py
    python scripts/hostinger_setup_storage.py --root /home/u123456/tic-storage
    python scripts/hostinger_setup_storage.py --copy-existing

Safe to re-run: existing files are never overwritten.
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import tempfile
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
RELEASE_DIRS = (PROJECT_ROOT / "backend" / "data", PROJECT_ROOT / "backend" / "uploads")
SEED_COLLECTIONS = ("cars.json", "slips.json", "submissions.json", "employees.json")


def resolve_root(raw: str | None) -> Path:
    candidate = (raw or os.environ.get("TIC_STORAGE_ROOT") or "").strip()
    if candidate:
        return Path(candidate).expanduser().resolve()
    return (Path.home() / "tic-storage").resolve()


def check_outside_release(root: Path) -> None:
    if root.is_relative_to(PROJECT_ROOT):
        raise SystemExit(
            f"Refusing to use {root}.\n"
            f"It is inside the application folder ({PROJECT_ROOT}), which Hostinger\n"
            "replaces on every deployment. Live duty slips and images would be erased.\n"
            "Choose a location outside it, for example /home/<account>/tic-storage."
        )


def verify_writable(path: Path) -> None:
    try:
        with tempfile.NamedTemporaryFile(dir=path, prefix=".tic-write-probe-", delete=True) as probe:
            probe.write(b"ok")
            probe.flush()
    except OSError as exc:
        raise SystemExit(
            f"Cannot write to {path}: {exc}\n"
            "Give the application's user ownership, e.g. chown -R $USER {path}"
        ) from exc


def restrict_permissions(path: Path) -> None:
    """Duty slips hold guest names, phone numbers, and GPS traces."""
    try:
        path.chmod(0o700)
    except OSError:
        pass  # Windows and some shared hosts do not support this.


def copy_existing(data_dir: Path, uploads_dir: Path) -> None:
    for source, destination in zip(RELEASE_DIRS, (data_dir, uploads_dir)):
        if not source.exists():
            continue
        copied = 0
        for item in source.rglob("*"):
            if not item.is_file() or item.name.endswith(".lock"):
                continue
            target = destination / item.relative_to(source)
            if target.exists():
                continue
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(item, target)
            copied += 1
        print(f"  copied {copied} new file(s) from {source}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", help="Storage folder (default: ~/tic-storage)")
    parser.add_argument(
        "--copy-existing",
        action="store_true",
        help="Also copy records already in backend/data and backend/uploads",
    )
    args = parser.parse_args()

    root = resolve_root(args.root)
    check_outside_release(root)

    data_dir = root / "data"
    uploads_dir = root / "uploads"
    print(f"Storage root: {root}")

    for path in (root, data_dir, uploads_dir, uploads_dir / "image", data_dir / "deleted-records"):
        path.mkdir(parents=True, exist_ok=True)
    restrict_permissions(root)

    verify_writable(data_dir)
    verify_writable(uploads_dir)

    for name in SEED_COLLECTIONS:
        target = data_dir / name
        if not target.exists():
            target.write_text("[]", encoding="utf-8")

    if args.copy_existing:
        print("Copying records already in the application folder:")
        copy_existing(data_dir, uploads_dir)

    slips = json.loads((data_dir / "slips.json").read_text(encoding="utf-8"))
    images = sum(1 for item in (uploads_dir / "image").rglob("*") if item.is_file())

    print("\nReady.")
    print(f"  data    : {data_dir}  ({len(slips)} duty slip record(s))")
    print(f"  uploads : {uploads_dir}  ({images} image file(s))")
    print("\nSet these in the Hostinger panel (Python App -> Environment variables):\n")
    print("  TIC_STORAGE_BACKEND=json")
    print(f"  TIC_DATA_DIR={data_dir}")
    print(f"  TIC_UPLOADS_DIR={uploads_dir}")
    print("\nThen verify with:  python scripts/hostinger_preflight.py")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
