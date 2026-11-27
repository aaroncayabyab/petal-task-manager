"""Focus sessions (Pomodoro and count-up), daily reminders, and the desktop notification bridge."""

import shutil
import subprocess
import sys
from datetime import date

from fastapi import APIRouter
from sqlmodel import col, func, select

from ..models import (
    FocusSession,
    FocusSessionCreate,
    FocusSessionRead,
    FocusToday,
    Notification,
    ReminderClaim,
    ReminderClaimed,
)
from .. import native_notify, reminders
from .common import SessionDep

router = APIRouter(prefix="/api", tags=["focus"])


@router.post("/focus/sessions", response_model=FocusSessionRead, status_code=201)
def record_session(body: FocusSessionCreate, session: SessionDep):
    row = FocusSession.model_validate(body)
    row.intention = row.intention.strip()
    session.add(row)
    session.commit()
    session.refresh(row)
    return row


@router.get("/focus/today", response_model=FocusToday)
def focus_today(session: SessionDep, on: date | None = None):
    """Today's focus total for the client's local date."""
    on = on or date.today()
    seconds, sessions, pomodoros = session.exec(
        select(
            func.coalesce(func.sum(FocusSession.seconds), 0),
            func.count(col(FocusSession.id)),
            func.coalesce(func.sum(FocusSession.completed), 0),
        ).where(FocusSession.local_date == on)
    ).one()
    return FocusToday(date=on, seconds=int(seconds), sessions=int(sessions), pomodoros=int(pomodoros))


@router.post("/reminders/claim", response_model=ReminderClaimed)
def claim_reminder(body: ReminderClaim, session: SessionDep):
    """Claim today's morning or evening reminder.

    The app calls this once the reminder time has passed; the first call of the day marks it
    sent (so several open windows never double up) and reports what's open. It says `send`
    only when reminders are on and there is at least one open to-do or board task.
    """
    return reminders.claim(session, body.slot, body.local_date)


def _applescript_string(s: str) -> str:
    return '"' + s.replace("\\", "\\\\").replace('"', '\\"') + '"'


@router.post("/notify", status_code=204)
def notify(body: Notification):
    """Show a native notification (the desktop app's WebKit has no web notifications).

    Inside Petal.app: posted by the app itself, so it appears as Petal (see native_notify).
    Unpackaged on a Mac (development): osascript, which macOS attributes to Script Editor.
    Elsewhere (e.g. Docker on Linux) a quiet no-op; browsers use the Notification API instead.
    """
    if native_notify.ready():
        native_notify.send(body.title, body.body)
        return
    if sys.platform != "darwin" or not shutil.which("osascript"):
        return
    script = f"display notification {_applescript_string(body.body)} with title {_applescript_string(body.title)}"
    subprocess.Popen(["osascript", "-e", script], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
