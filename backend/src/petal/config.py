"""Runtime paths. Everything that differs between dev, Docker and the .app lives here."""

import os
import sys
from pathlib import Path

PACKAGE_DIR = Path(__file__).resolve().parent

MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024
DONE_ARCHIVE_AFTER_HOURS = 24
SWEEP_INTERVAL_SECONDS = 300


def data_dir() -> Path:
    """Where the SQLite file and attachments live (PETAL_DATA_DIR, else ./data)."""
    path = Path(os.environ.get("PETAL_DATA_DIR", Path.cwd() / "data")).expanduser()
    path.mkdir(parents=True, exist_ok=True)
    return path


def attachments_dir() -> Path:
    path = data_dir() / "attachments"
    path.mkdir(parents=True, exist_ok=True)
    return path


def static_dir() -> Path | None:
    """The built Next.js export, if present.

    Checked in order: PETAL_STATIC_DIR, the PyInstaller bundle, the package's own static/.
    """
    candidates: list[Path] = []
    if env := os.environ.get("PETAL_STATIC_DIR"):
        candidates.append(Path(env))
    if bundle := getattr(sys, "_MEIPASS", None):
        candidates.append(Path(bundle) / "static")
    candidates.append(PACKAGE_DIR / "static")
    return next((p for p in candidates if (p / "index.html").is_file()), None)
