"""Daily reminders: shared claim logic, and the background helper that sends them while Petal
is closed.

How it fits together on macOS:

* While Petal is open, the page claims each reminder after its time (POST /api/reminders/claim)
  and shows the notification.
* While Petal is closed, a LaunchAgent (~/Library/LaunchAgents/app.petal.reminders.plist) runs
  `Petal.app/Contents/MacOS/Petal --remind` at the reminder times. The helper claims the
  reminder straight from the database and posts it through Petal's own notifications, so it
  still appears as Petal, then exits. launchd runs a missed time once the Mac wakes.
* Both paths share `claim()` and the "sent today" marks in the database, so a reminder goes
  out at most once per day, whichever path gets there first.

The agent is (re)written when Petal starts and whenever the reminder settings change, and is
removed when reminders are turned off. Only the packaged macOS app manages it.
"""

import logging
import os
import plistlib
import subprocess
import sys
import time
from datetime import date, datetime
from pathlib import Path

from sqlmodel import Session, col, func, select

from .models import BoardColumn, ReminderClaimed, Settings, Task, Todo

log = logging.getLogger("petal.reminders")

LABEL = "app.petal.reminders"
SLOTS = ("morning", "evening")


# ---------- claiming ----------


def open_counts(session: Session) -> tuple[int, int]:
    """(open to-dos, board tasks not yet Done)."""
    todos = session.exec(select(func.count(col(Todo.id))).where(col(Todo.done_at).is_(None))).one()
    done = session.exec(select(BoardColumn).where(BoardColumn.is_done)).first()
    q = select(func.count(col(Task.id))).where(col(Task.archived_at).is_(None), col(Task.column_id).is_not(None))
    if done is not None:
        q = q.where(Task.column_id != done.id)
    return int(todos), int(session.exec(q).one())


def claim(session: Session, slot: str, local_date: date) -> ReminderClaimed:
    """Claim today's `slot` reminder. The first claim of the day marks it sent, so it goes out
    at most once; `send` is true only if reminders are on and something is open."""
    settings = session.get(Settings, 1) or Settings()
    field = f"reminder_{slot}_sent"
    already = getattr(settings, field) == local_date
    todos, tasks = open_counts(session)
    if not already:
        setattr(settings, field, local_date)
        session.add(settings)
        session.commit()
    send = settings.reminders_enabled and not already and (todos + tasks) > 0
    return ReminderClaimed(send=send, todos=todos, tasks=tasks)


def due_slot(settings: Settings, now: datetime) -> str | None:
    """The most recent reminder whose time has passed today (None before the morning one).

    launchd may run the helper late (after sleep), so any time up to the next reminder counts.
    """
    passed = [s for s in SLOTS if getattr(settings, f"reminder_{s}") <= f"{now:%H:%M}"]
    return max(passed, key=lambda s: getattr(settings, f"reminder_{s}"), default=None)


# ---------- notification text (the helper has no page, so it carries its own words) ----------

_TEXT = {
    "en": ("Good morning", "Evening check-in", "You have {items} open.", ("1 to-do", "{n} to-dos"), ("1 board task", "{n} board tasks"), " and "),
    "es": ("Buenos días", "Repaso de la tarde", "Tienes {items} por hacer.", ("1 pendiente", "{n} pendientes"), ("1 tarea del tablero", "{n} tareas del tablero"), " y "),
    "ko": ("좋은 아침이에요", "저녁 점검", "{items}가 남아 있어요.", ("할 일 1개", "할 일 {n}개"), ("보드 작업 1개", "보드 작업 {n}개"), ", "),
    "tl": ("Magandang umaga", "Pagsilip sa gabi", "May {items} ka pang bukas.", ("1 gagawin", "{n} gagawin"), ("1 task sa board", "{n} task sa board"), " at "),
    "it": ("Buongiorno", "Il punto della sera", "Hai ancora {items} in sospeso.", ("1 cosa da fare", "{n} cose da fare"), ("1 attività", "{n} attività"), " e "),
    "pt": ("Bom dia", "Resumo da noite", "Você tem {items} em aberto.", ("1 tarefa", "{n} tarefas"), ("1 tarefa do quadro", "{n} tarefas do quadro"), " e "),
    "zh": ("早上好", "晚间小结", "你还有 {items}未完成。", ("1 项待办", "{n} 项待办"), ("1 个看板任务", "{n} 个看板任务"), "和 "),
}


def text(language: str, slot: str, todos: int, tasks: int) -> tuple[str, str]:
    morning, evening, body, todo_words, task_words, joiner = _TEXT.get(language, _TEXT["en"])
    parts = []
    for n, (one, many) in ((todos, todo_words), (tasks, task_words)):
        if n:
            parts.append(one if n == 1 else many.format(n=n))
    return (morning if slot == "morning" else evening), body.format(items=joiner.join(parts))


# ---------- the background helper ----------


def run_helper(slot: str | None = None) -> int:
    """`Petal --remind [morning|evening]`: claim the due reminder and notify, then exit."""
    from . import native_notify
    from .db import get_engine, init_db

    init_db()
    with Session(get_engine()) as session:
        settings = session.get(Settings, 1) or Settings()
        slot = slot or due_slot(settings, datetime.now())
        if slot is None or not settings.reminders_enabled:
            return 0
        result = claim(session, slot, date.today())
        if not result.send:
            return 0
        title, body = text(settings.ui_language, slot, result.todos, result.tasks)

    native_notify.setup(ask=False)
    if not native_notify.ready():
        return 1
    done = native_notify.send(title, body)
    # The request is delivered asynchronously; give it a moment before the process exits.
    deadline = time.monotonic() + 5
    while not done.is_set() and time.monotonic() < deadline:
        native_notify.spin(0.1)
    return 0


# ---------- the LaunchAgent ----------


def agent_path() -> Path:
    return Path.home() / "Library" / "LaunchAgents" / f"{LABEL}.plist"


def agent_plist(settings: Settings, executable: str, data_dir: str) -> dict:
    times = []
    for slot in SLOTS:
        h, m = map(int, getattr(settings, f"reminder_{slot}").split(":"))
        times.append({"Hour": h, "Minute": m})
    return {
        "Label": LABEL,
        "ProgramArguments": [executable, "--remind"],
        "StartCalendarInterval": times,
        "EnvironmentVariables": {"PETAL_DATA_DIR": data_dir},
        "ProcessType": "Background",
        "StandardOutPath": "/dev/null",
        "StandardErrorPath": "/dev/null",
    }


def manages_agent() -> bool:
    """Only the packaged macOS app installs the agent (dev runs and Docker don't)."""
    return sys.platform == "darwin" and bool(getattr(sys, "frozen", False)) and not os.environ.get("PETAL_NO_AGENT")


def _launchctl(*args: str) -> None:
    subprocess.run(["launchctl", *args], capture_output=True, check=False)


def sync_agent(settings: Settings, path: Path | None = None, executable: str | None = None) -> None:
    """Install, update or remove the reminders LaunchAgent to match the settings."""
    from . import config

    path = path or agent_path()
    domain = f"gui/{os.getuid()}"
    try:
        if not settings.reminders_enabled:
            if path.exists():
                _launchctl("bootout", domain, str(path))
                path.unlink(missing_ok=True)
            return
        plist = agent_plist(settings, executable or sys.executable, str(config.data_dir()))
        new = plistlib.dumps(plist)
        if path.exists() and path.read_bytes() == new:
            return  # unchanged: leave the loaded agent alone
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(new)
        _launchctl("bootout", domain, str(path))  # reload with the new times
        _launchctl("bootstrap", domain, str(path))
    except Exception:  # reminders are a nicety; never break the app over them
        log.exception("could not update the reminders agent")
