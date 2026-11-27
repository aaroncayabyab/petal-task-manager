"""Database tables and API schemas."""

from datetime import UTC, date, datetime
from typing import Annotated, ClassVar, Literal

from pydantic import StringConstraints

from sqlalchemy import DateTime
from sqlalchemy.types import TypeDecorator
from sqlmodel import Field, SQLModel


def utcnow() -> datetime:
    return datetime.now(UTC)


class UTCDateTime(TypeDecorator):
    """Stores naive UTC in SQLite, hands back timezone-aware datetimes."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is not None and value.tzinfo is not None:
            value = value.astimezone(UTC).replace(tzinfo=None)
        return value

    def process_result_value(self, value, dialect):
        return value.replace(tzinfo=UTC) if value is not None else None


def Text(max_length: int):
    """A string that is trimmed before validation, so whitespace-only input is rejected."""
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=max_length)]


# A 24-hour local time, "HH:MM".
ClockTime = Annotated[str, StringConstraints(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")]


def _ts(**kw):
    return Field(default=None, sa_type=UTCDateTime, **kw)


# Light themes, then dark ones (a deep background with a soft accent).
Theme = Literal["blush", "lavender", "sage", "peach", "navy", "black", "plum", "forest"]
Mode = Literal["light", "dark", "system"]
# Interface and greeting languages, in rotation order (the frontend holds the text).
Language = Literal["en", "es", "ko", "tl", "it", "pt", "zh"]
FocusSound = Literal["none", "rain", "drizzle", "waves", "brown"]
FocusKind = Literal["pomodoro", "countup"]
Logo = Literal["flower", "bunny", "butterfly", "bow"]


# ---------- settings ----------


class Settings(SQLModel, table=True):
    id: int = Field(default=1, primary_key=True)
    name: str = "lovely"
    theme: str = "blush"
    mode: str = "system"
    logo: str = "flower"  # the mark in the nav and around the app
    onboarded: bool = False  # the one-off welcome page has been completed
    ui_language: str = "en"  # the app's interface language
    cute: bool = True  # little time-of-day animations around the app
    dim_with_time: bool = True  # the background darkens from morning to night
    greeting_rotate: bool = True  # a new language each day
    greeting_language: str = "en"  # used when not rotating
    greeting_today: str | None = None  # "just for today" override…
    greeting_today_date: date | None = None  # …and the (client-local) day it applies to
    # Focus (Pomodoro) preferences
    focus_minutes: int = 25
    break_minutes: int = 5
    long_break_minutes: int = 15
    long_break_every: int = 4  # a long break after this many focus sessions
    focus_auto_start: bool = False  # start the next phase automatically
    focus_chime: bool = True
    focus_notify: bool = True
    focus_sound: str = "none"  # ambient sound while focusing
    focus_volume: float = 0.5
    # Daily reminders (only sent when something is open)
    reminders_enabled: bool = True
    reminder_morning: str = "09:00"  # local HH:MM
    reminder_evening: str = "18:00"
    reminder_morning_sent: date | None = None  # the last local day each one went out
    reminder_evening_sent: date | None = None


class SettingsRead(SQLModel):
    name: str
    theme: Theme
    mode: Mode
    logo: Logo
    onboarded: bool
    ui_language: Language
    cute: bool
    dim_with_time: bool
    greeting_rotate: bool
    greeting_language: Language
    greeting_today: Language | None
    greeting_today_date: date | None
    focus_minutes: int
    break_minutes: int
    long_break_minutes: int
    long_break_every: int
    focus_auto_start: bool
    focus_chime: bool
    focus_notify: bool
    focus_sound: FocusSound
    focus_volume: float
    reminders_enabled: bool
    reminder_morning: str
    reminder_evening: str


class SettingsUpdate(SQLModel):
    name: Text(60) | None = None
    theme: Theme | None = None
    mode: Mode | None = None
    logo: Logo | None = None
    onboarded: bool | None = None
    ui_language: Language | None = None
    cute: bool | None = None
    dim_with_time: bool | None = None
    greeting_rotate: bool | None = None
    greeting_language: Language | None = None
    greeting_today: Language | None = None
    greeting_today_date: date | None = None
    focus_minutes: int | None = Field(default=None, ge=1, le=180)
    break_minutes: int | None = Field(default=None, ge=1, le=60)
    long_break_minutes: int | None = Field(default=None, ge=1, le=90)
    long_break_every: int | None = Field(default=None, ge=2, le=12)
    focus_auto_start: bool | None = None
    focus_chime: bool | None = None
    focus_notify: bool | None = None
    focus_sound: FocusSound | None = None
    focus_volume: float | None = Field(default=None, ge=0, le=1)
    reminders_enabled: bool | None = None
    reminder_morning: ClockTime | None = None
    reminder_evening: ClockTime | None = None

    # Only the "just for today" pair may be cleared with an explicit null.
    NULLABLE: ClassVar[tuple[str, ...]] = ("greeting_today", "greeting_today_date")


# ---------- todos ----------


class Todo(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    text: str
    position: int = 0
    created_at: datetime = Field(default_factory=utcnow, sa_type=UTCDateTime)
    done_at: datetime | None = _ts(index=True)


class TodoCreate(SQLModel):
    text: Text(500)


class TodoUpdate(SQLModel):
    text: Text(500) | None = None
    done: bool | None = None


class TodoRead(SQLModel):
    id: int
    text: str
    position: int
    created_at: datetime
    done_at: datetime | None


# ---------- board ----------


class BoardColumn(SQLModel, table=True):
    __tablename__ = "board_column"

    id: int | None = Field(default=None, primary_key=True)
    name: str
    position: int = 0
    is_done: bool = False


class ColumnCreate(SQLModel):
    name: Text(60)


class ColumnUpdate(SQLModel):
    name: Text(60) | None = None
    is_done: Literal[True] | None = None  # you can only *make* a column the done column


class ColumnRead(SQLModel):
    id: int
    name: str
    position: int
    is_done: bool


class Task(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    title: str
    description: str = ""
    due_date: date | None = Field(default=None, index=True)
    column_id: int | None = Field(default=None, foreign_key="board_column.id", index=True)
    position: int = 0
    created_at: datetime = Field(default_factory=utcnow, sa_type=UTCDateTime)
    done_at: datetime | None = _ts()
    archived_at: datetime | None = _ts(index=True)


class TaskCreate(SQLModel):
    title: Text(200)
    description: str = Field(default="", max_length=10_000)
    due_date: date | None = None
    column_id: int


class TaskUpdate(SQLModel):
    title: Text(200) | None = None
    description: str | None = Field(default=None, max_length=10_000)
    due_date: date | None = None


class TaskMove(SQLModel):
    column_id: int
    index: int = Field(ge=0)


class Attachment(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    task_id: int = Field(foreign_key="task.id", index=True)
    filename: str
    stored_name: str
    content_type: str = "application/octet-stream"
    size: int = 0
    created_at: datetime = Field(default_factory=utcnow, sa_type=UTCDateTime)


class Subtask(SQLModel, table=True):
    """An optional checklist step inside a board task."""

    id: int | None = Field(default=None, primary_key=True)
    task_id: int = Field(foreign_key="task.id", index=True)
    text: str
    done: bool = False
    position: int = 0
    created_at: datetime = Field(default_factory=utcnow, sa_type=UTCDateTime)


class SubtaskCreate(SQLModel):
    text: Text(200)


class SubtaskUpdate(SQLModel):
    text: Text(200) | None = None
    done: bool | None = None


class SubtaskRead(SQLModel):
    id: int
    text: str
    done: bool
    position: int


class AttachmentRead(SQLModel):
    id: int
    filename: str
    content_type: str
    size: int
    created_at: datetime


class Order(SQLModel):
    ids: list[int]


class TaskRead(SQLModel):
    id: int
    title: str
    description: str
    due_date: date | None
    column_id: int | None
    position: int
    created_at: datetime
    done_at: datetime | None
    archived_at: datetime | None
    attachments: list[AttachmentRead] = []
    subtasks: list[SubtaskRead] = []


class BoardRead(SQLModel):
    columns: list[ColumnRead]
    tasks: list[TaskRead]


class TodayRead(SQLModel):
    date: date
    todos: list[TodoRead]
    due_today: list[TaskRead]
    overdue: list[TaskRead]
    upcoming: list[TaskRead]  # due in the next 7 days, soonest first


class ArchiveRead(SQLModel):
    todos: list[TodoRead]
    tasks: list[TaskRead]


# ---------- focus ----------


class FocusSession(SQLModel, table=True):
    """One finished stretch of focus (breaks aren't recorded)."""

    __tablename__ = "focus_session"

    id: int | None = Field(default=None, primary_key=True)
    kind: str  # "pomodoro" | "countup"
    seconds: int  # time actually spent focusing
    completed: bool = False  # a Pomodoro that ran its full length
    local_date: date = Field(index=True)  # the client's day, so "today" turns at local midnight
    intention: str = ""
    todo_id: int | None = None
    task_id: int | None = None
    created_at: datetime = Field(default_factory=utcnow, sa_type=UTCDateTime)


class FocusSessionCreate(SQLModel):
    kind: FocusKind
    seconds: int = Field(ge=1, le=24 * 3600)
    completed: bool = False
    local_date: date
    intention: str = Field(default="", max_length=500)
    todo_id: int | None = None
    task_id: int | None = None


class FocusSessionRead(SQLModel):
    id: int
    kind: FocusKind
    seconds: int
    completed: bool
    local_date: date
    intention: str
    created_at: datetime


class FocusToday(SQLModel):
    date: date
    seconds: int
    sessions: int
    pomodoros: int


class Notification(SQLModel):
    title: str = Field(min_length=1, max_length=120)
    body: str = Field(default="", max_length=300)


ReminderSlot = Literal["morning", "evening"]


class ReminderClaim(SQLModel):
    slot: ReminderSlot
    local_date: date


class ReminderClaimed(SQLModel):
    send: bool  # true at most once per slot per day, and only if something is open
    todos: int
    tasks: int
