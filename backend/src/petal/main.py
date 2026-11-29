"""FastAPI app: the JSON API under /api plus the static Next.js export at /."""

import asyncio
import contextlib
import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from sqlmodel import Session

from . import config
from . import reminders, versioning
from .db import archive_stale_done, get_engine, init_db
from .models import Settings
from .routers import board, focus, overview, tags, todos
from .security import LocalOnly

log = logging.getLogger("petal")


async def _sweep_forever() -> None:
    while True:
        await asyncio.sleep(config.SWEEP_INTERVAL_SECONDS)
        try:
            with Session(get_engine()) as session:
                archive_stale_done(session)
        except Exception:  # keep sweeping even if one pass fails
            log.exception("archive sweep failed")


@asynccontextmanager
async def lifespan(_: FastAPI):
    versioning.backup_on_upgrade(config.data_dir())  # before the schema can change
    init_db()
    with Session(get_engine()) as session:
        archive_stale_done(session)
        if reminders.manages_agent():
            reminders.sync_agent(session.get(Settings, 1) or Settings())  # e.g. Petal.app moved
    task = asyncio.create_task(_sweep_forever())
    yield
    task.cancel()
    with contextlib.suppress(asyncio.CancelledError):
        await task


def create_app() -> FastAPI:
    app = FastAPI(title="Petal", lifespan=lifespan)
    # Only for `scripts/dev.sh`, where Next runs on :3000. Production is same-origin.
    if origins := os.environ.get("PETAL_CORS_ORIGINS"):
        app.add_middleware(
            CORSMiddleware, allow_origins=origins.split(","), allow_methods=["*"], allow_headers=["*"]
        )
    # Added last, so it runs first: other websites can't reach the API (see security.py).
    app.add_middleware(LocalOnly)
    app.include_router(todos.router)
    app.include_router(board.router)
    app.include_router(tags.router)
    app.include_router(overview.router)
    app.include_router(focus.router)

    @app.get("/api/health")
    def health():
        return {"ok": True, "version": versioning.current_version()}

    if (static := config.static_dir()) is not None:
        _mount_frontend(app, static)
    return app


def _mount_frontend(app: FastAPI, root: Path) -> None:
    """Serve the static export: /board -> board.html or board/index.html, else 404.html."""
    root = root.resolve()

    # HEAD too: Next's client router probes links with HEAD requests.
    @app.api_route("/{path:path}", methods=["GET", "HEAD"], include_in_schema=False)
    def frontend(path: str, request: Request):
        if path.startswith("api/"):
            raise HTTPException(404)
        candidate = (root / path).resolve()
        if not candidate.is_relative_to(root):
            raise HTTPException(404)
        for option in (candidate, candidate / "index.html", candidate.with_suffix(".html")):
            if option.is_file():
                return FileResponse(option)
        return FileResponse(root / "404.html", status_code=404)


app = create_app()
