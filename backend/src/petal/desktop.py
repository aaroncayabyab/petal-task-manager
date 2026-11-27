"""The macOS app: FastAPI on a private localhost port, shown in a native WebKit window.

Built into Petal.app by scripts/package.sh (PyInstaller). Run it unpackaged with
`uv run --group desktop python -m petal.desktop` after building the frontend.
"""

import os
import socket
import sys
import threading
import time
import urllib.request
from pathlib import Path


# A fixed port keeps the page's origin stable between launches, so the web view's saved
# preferences (theme, language) are found again and the first frame is already right.
PREFERRED_PORT = 47326


def _port() -> int:
    """The preferred port if it's free, else any free one."""
    for candidate in (PREFERRED_PORT, 0):
        with socket.socket() as s:
            # Like uvicorn, allow reuse: a port in TIME_WAIT from the last quit is fine.
            s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            try:
                s.bind(("127.0.0.1", candidate))
            except OSError:
                continue
            return s.getsockname()[1]
    raise RuntimeError("no free port")


# The window's own colour, shown before the page paints: the theme's light or dark wash.
WINDOW_COLOURS = {
    "blush": ("#FADDE2", "#DFA3AE"),
    "lavender": ("#E7DDFB", "#B9A3E6"),
    "sage": ("#D9EEDD", "#9FCBA8"),
    "peach": ("#FCE3D2", "#E9B08D"),
    "navy": ("#1B2442", "#141B33"),
    "black": ("#141416", "#0B0B0D"),
    "plum": ("#36203A", "#28172C"),
    "forest": ("#1B2E24", "#13221A"),
}


def _saved_look(data_dir: Path) -> tuple[str, str]:
    """(theme, mode) from the database, or the defaults on first launch."""
    try:
        import sqlite3

        with sqlite3.connect(data_dir / "petal.db") as db:
            row = db.execute("SELECT theme, mode FROM settings WHERE id = 1").fetchone()
            if row:
                return row[0], row[1]
    except Exception:
        pass  # first launch: no database yet
    return "blush", "system"


def _window_colour(data_dir: Path) -> str:
    """Match the saved theme and mode so opening the app never flashes the wrong colour."""
    theme, mode = _saved_look(data_dir)
    if mode == "system":
        import subprocess

        style = subprocess.run(
            ["defaults", "read", "-g", "AppleInterfaceStyle"], capture_output=True, text=True
        ).stdout.strip()
        mode = "dark" if style == "Dark" else "light"
    light, dark = WINDOW_COLOURS.get(theme, WINDOW_COLOURS["blush"])
    return dark if mode == "dark" else light


def set_window_appearance(window, mode: str) -> None:
    """Make the native window (title bar, scrollbars, controls) follow Petal's Light/Dark.

    Without this the frame follows macOS, so choosing Light inside Petal on a Mac set to Dark
    leaves a dark title bar over a light page. "system" hands the choice back to macOS.
    """
    try:
        from AppKit import NSAppearance
        from PyObjCTools import AppHelper

        name = {"light": "NSAppearanceNameAqua", "dark": "NSAppearanceNameDarkAqua"}.get(mode)

        def apply():
            native = window.native
            nswindow = native.window() if hasattr(native, "window") else native
            nswindow.setAppearance_(NSAppearance.appearanceNamed_(name) if name else None)

        AppHelper.callAfter(apply)  # AppKit must be touched on the main thread
    except Exception:
        pass  # cosmetic; never break the app over it


class Bridge:
    """Methods the page can call in the desktop app (window.pywebview.api.*)."""

    def __init__(self):
        self._window = None  # private: pywebview only exposes public members to the page

    def set_appearance(self, mode: str) -> None:
        if self._window is not None and mode in ("light", "dark", "system"):
            set_window_appearance(self._window, mode)


def _wait_until_up(url: str, timeout: float = 15) -> None:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1):
                return
        except OSError:
            time.sleep(0.1)
    raise RuntimeError(f"Petal's server did not start at {url}")


def main() -> None:
    os.environ.setdefault("PETAL_DATA_DIR", str(Path.home() / "Library" / "Application Support" / "Petal"))

    # Background reminder helper (run by the LaunchAgent while Petal is closed): no window.
    if "--remind" in sys.argv:
        from petal import reminders

        slot = next((a for a in sys.argv if a in reminders.SLOTS), None)
        sys.exit(reminders.run_helper(slot))
    if "PETAL_STATIC_DIR" not in os.environ and not getattr(sys, "frozen", False):
        # Unpackaged run: use the freshly built Next.js export.
        os.environ["PETAL_STATIC_DIR"] = str(Path(__file__).resolve().parents[3] / "frontend" / "out")

    # Imported after the environment is set: the app reads paths at import time.
    import uvicorn
    import webview

    from petal import native_notify
    from petal.main import app

    native_notify.setup()  # permission prompt on first launch; banners even while in front

    port = _port()
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=port, log_level="warning"))
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    base = f"http://127.0.0.1:{port}"
    _wait_until_up(f"{base}/api/health")

    webview.settings["OPEN_EXTERNAL_LINKS_IN_BROWSER"] = True  # attachments open in the default app/browser
    bridge = Bridge()
    window = webview.create_window(
        "Petal",
        base,
        width=1320,
        height=860,
        min_size=(960, 680),
        js_api=bridge,
        background_color=_window_colour(Path(os.environ["PETAL_DATA_DIR"])),
    )
    # Persistent web storage (pywebview defaults to private mode, which forgets everything on
    # quit): without it every launch paints in the default Light theme, then flips. On macOS
    # WebKit keeps it in ~/Library/WebKit/<bundle id>/.
    bridge._window = window
    _, mode = _saved_look(Path(os.environ["PETAL_DATA_DIR"]))
    webview.start(lambda: set_window_appearance(window, mode), private_mode=False)

    server.should_exit = True
    thread.join(timeout=5)


if __name__ == "__main__":
    main()
