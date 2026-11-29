"""Engine, session dependency, first-run seed and the done-column archive sweep."""

from collections.abc import Iterator
from datetime import timedelta
from functools import lru_cache

from sqlalchemy import Engine, event
from sqlmodel import Session, SQLModel, create_engine, select

from . import config
from .models import (
    Attachment,
    BoardColumn,
    FocusSession,
    Settings,
    Subtask,
    SubtaskItem,
    Tag,
    Task,
    TaskTag,
    Todo,
    utcnow,
)
from .ordering import reindex, tasks_in

DEFAULT_COLUMNS = [("Not Started", False), ("In Progress", False), ("Done", True)]


@lru_cache
def get_engine() -> Engine:
    url = f"sqlite:///{config.data_dir() / 'petal.db'}"
    engine = create_engine(url, connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def _pragmas(conn, _record):
        cur = conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.execute("PRAGMA journal_mode=WAL")
        cur.close()

    return engine


# Columns added after the first release: (table, column, SQL type, default).
# create_all() never alters existing tables, so older databases get them here.
_ADDED_COLUMNS = [
    ("settings", "onboarded", "BOOLEAN", "0"),
    ("settings", "greeting_rotate", "BOOLEAN", "1"),
    ("settings", "greeting_language", "VARCHAR", "'en'"),
    ("settings", "greeting_today", "VARCHAR", "NULL"),
    ("settings", "greeting_today_date", "DATE", "NULL"),
    ("settings", "ui_language", "VARCHAR", "'en'"),
    ("settings", "cute", "BOOLEAN", "1"),
    ("settings", "dim_with_time", "BOOLEAN", "1"),
    ("settings", "focus_minutes", "INTEGER", "25"),
    ("settings", "break_minutes", "INTEGER", "5"),
    ("settings", "long_break_minutes", "INTEGER", "15"),
    ("settings", "long_break_every", "INTEGER", "4"),
    ("settings", "focus_auto_start", "BOOLEAN", "0"),
    ("settings", "focus_chime", "BOOLEAN", "1"),
    ("settings", "focus_notify", "BOOLEAN", "1"),
    ("settings", "focus_sound", "VARCHAR", "'none'"),
    ("settings", "focus_volume", "FLOAT", "0.5"),
    ("settings", "reminders_enabled", "BOOLEAN", "1"),
    ("settings", "reminder_morning", "VARCHAR", "'09:00'"),
    ("settings", "reminder_evening", "VARCHAR", "'18:00'"),
    ("settings", "reminder_morning_sent", "DATE", "NULL"),
    ("settings", "reminder_evening_sent", "DATE", "NULL"),
    ("settings", "logo", "VARCHAR", "'flower'"),
    ("settings", "accent_color", "VARCHAR", "NULL"),
    ("board_column", "color", "VARCHAR", "NULL"),
]


def _migrate(engine: Engine) -> None:
    with engine.begin() as conn:
        _add_columns(conn)


def _add_columns(conn) -> None:
    for table, column, sql_type, default in _ADDED_COLUMNS:
        existing = {row[1] for row in conn.exec_driver_sql(f"PRAGMA table_info({table})")}
        if column in existing:
            continue
        not_null = "" if default == "NULL" else f" NOT NULL DEFAULT {default}"
        conn.exec_driver_sql(f"ALTER TABLE {table} ADD COLUMN {column} {sql_type}{not_null}")
        if (table, column) == ("settings", "onboarded"):
            # Anyone who already picked a name has effectively been welcomed.
            conn.exec_driver_sql("UPDATE settings SET onboarded = 1 WHERE name != 'lovely'")


def init_db() -> None:
    engine = get_engine()
    SQLModel.metadata.create_all(engine)
    _migrate(engine)
    with Session(engine) as session:
        _seed(session)


def _seed(session: Session) -> None:
    """Default settings and the three starter columns, where missing."""
    if session.get(Settings, 1) is None:
        session.add(Settings())
    if session.exec(select(BoardColumn)).first() is None:
        for i, (name, is_done) in enumerate(DEFAULT_COLUMNS):
            session.add(BoardColumn(name=name, position=i, is_done=is_done))
    session.commit()


def reset_all(session: Session) -> None:
    """Delete every to-do, task, column, attachment (and its file) and setting, then reseed.

    Petal comes back exactly as on first launch, starting at the welcome screen.
    """
    children_first = (FocusSession, Attachment, SubtaskItem, Subtask, TaskTag, Tag, Task, Todo, BoardColumn, Settings)
    for model in children_first:
        for row in session.exec(select(model)).all():
            session.delete(row)
    session.commit()
    for f in config.attachments_dir().iterdir():
        if f.is_file():
            f.unlink(missing_ok=True)
    _seed(session)


def get_session() -> Iterator[Session]:
    with Session(get_engine()) as session:
        yield session


def archive_stale_done(session: Session) -> int:
    """Archive tasks that have sat in the done column for 24h. Returns how many moved."""
    cutoff = utcnow() - timedelta(hours=config.DONE_ARCHIVE_AFTER_HOURS)
    stale = session.exec(
        select(Task).where(
            Task.archived_at.is_(None),  # type: ignore[union-attr]
            Task.done_at.is_not(None),  # type: ignore[union-attr]
            Task.done_at <= cutoff,  # type: ignore[operator]
        )
    ).all()
    now = utcnow()
    emptied = {t.column_id for t in stale if t.column_id is not None}
    for task in stale:
        task.archived_at = now
        task.column_id = None
        session.add(task)
    if stale:
        session.flush()
        for column_id in emptied:
            reindex(tasks_in(session, column_id), session)
        session.commit()
    return len(stale)
