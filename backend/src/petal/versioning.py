"""The app's version, and a database backup whenever a new version first runs.

Updating Petal never touches its data (it lives outside the app, in the data folder), and the
database upgrades itself on launch. As a safety net, the first launch of a new version copies
the database to <data>/backups/ before anything else, keeping the most recent few.
"""

import logging
import sqlite3
from datetime import datetime
from importlib import metadata
from pathlib import Path

log = logging.getLogger("petal.versioning")

KEEP_BACKUPS = 5


def current_version() -> str:
    """From the package metadata (bundled into the app by package.sh)."""
    try:
        return metadata.version("petal")
    except metadata.PackageNotFoundError:
        return "0.0.0"


def backup_on_upgrade(data_dir: Path, version: str | None = None) -> Path | None:
    """If this version hasn't run against this data before, back the database up first.

    Returns the backup's path, or None when nothing needed doing (same version, or a brand
    new install with no data yet). Never raises: a failed backup must not stop Petal opening.
    """
    version = version or current_version()
    marker = data_dir / "version"
    db = data_dir / "petal.db"
    try:
        previous = marker.read_text().strip() if marker.exists() else None
        if previous == version:
            return None
        backup = None
        if db.exists():
            folder = data_dir / "backups"
            folder.mkdir(parents=True, exist_ok=True)
            stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
            backup = folder / f"petal-{previous or 'before'}-{stamp}.db"
            # SQLite's online backup copies a consistent snapshot, WAL included.
            with sqlite3.connect(db) as src, sqlite3.connect(backup) as dst:
                src.backup(dst)
                dst.execute("PRAGMA journal_mode=DELETE")  # one self-contained file, no -wal/-shm
            # Oldest first by time (names sort 0.10 before 0.9, so don't trust them).
            for old in sorted(folder.glob("petal-*.db"), key=lambda p: p.stat().st_mtime)[:-KEEP_BACKUPS]:
                old.unlink(missing_ok=True)
        marker.write_text(version)
        return backup
    except Exception:
        log.exception("could not back up before upgrading")
        return None
