"""Read-mostly views: settings, today's summary and the archive."""

from datetime import date, timedelta

from fastapi import APIRouter
from sqlmodel import col, select

from .. import reminders
from ..db import archive_stale_done, reset_all
from ..models import ArchiveRead, Settings, SettingsRead, SettingsUpdate, Task, TodayRead, Todo
from .common import SessionDep, done_column, tasks_read
from .todos import open_todos

router = APIRouter(prefix="/api", tags=["overview"])

UPCOMING_DAYS = 7  # how far ahead the homepage's Upcoming panel looks


@router.get("/settings", response_model=SettingsRead)
def get_settings(session: SessionDep):
    return session.get(Settings, 1)


@router.patch("/settings", response_model=SettingsRead)
def update_settings(body: SettingsUpdate, session: SessionDep):
    settings = session.get(Settings, 1) or Settings()
    data = body.model_dump(exclude_unset=True)
    data = {k: v for k, v in data.items() if v is not None or k in SettingsUpdate.NULLABLE}
    settings.sqlmodel_update(data)
    session.add(settings)
    session.commit()
    session.refresh(settings)
    if reminders.manages_agent() and data.keys() & {"reminders_enabled", "reminder_morning", "reminder_evening"}:
        reminders.sync_agent(settings)  # keep the closed-app reminders on the same schedule
    return settings


@router.post("/reset", status_code=204)
def reset(session: SessionDep):
    """Start over: delete everything and return to the welcome screen."""
    reset_all(session)
    if reminders.manages_agent():
        reminders.sync_agent(session.get(Settings, 1) or Settings())  # back to the default times


@router.get("/today", response_model=TodayRead)
def today(session: SessionDep, on: date | None = None):
    """What's left for `on` (the client's local date; the server's if omitted), and what's
    coming up in the week after it."""
    on = on or date.today()
    archive_stale_done(session)
    done = done_column(session)
    q = select(Task).where(
        col(Task.archived_at).is_(None),
        col(Task.column_id).is_not(None),
        col(Task.due_date).is_not(None),
        col(Task.due_date) <= on + timedelta(days=UPCOMING_DAYS),
    )
    if done is not None:
        q = q.where(Task.column_id != done.id)
    tasks = tasks_read(session, session.exec(q.order_by(col(Task.due_date), col(Task.position))).all())
    return TodayRead(
        date=on,
        todos=open_todos(session),
        due_today=[t for t in tasks if t.due_date == on],
        overdue=[t for t in tasks if t.due_date and t.due_date < on],
        upcoming=[t for t in tasks if t.due_date and t.due_date > on],
    )


@router.get("/archive", response_model=ArchiveRead)
def archive(session: SessionDep):
    archive_stale_done(session)
    todos = session.exec(
        select(Todo).where(col(Todo.done_at).is_not(None)).order_by(col(Todo.done_at).desc())
    ).all()
    tasks = session.exec(
        select(Task).where(col(Task.archived_at).is_not(None)).order_by(col(Task.archived_at).desc())
    ).all()
    return ArchiveRead(todos=list(todos), tasks=tasks_read(session, tasks))
