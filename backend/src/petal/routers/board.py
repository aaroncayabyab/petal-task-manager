"""Kanban: columns, tasks, moves, attachments."""

import re
import uuid

from fastapi import APIRouter, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlmodel import Session, col, select

from .. import config
from ..db import archive_stale_done
from ..models import (
    Attachment,
    AttachmentRead,
    BoardColumn,
    BoardRead,
    ColumnCreate,
    ColumnRead,
    ColumnUpdate,
    Order,
    Subtask,
    SubtaskCreate,
    SubtaskRead,
    SubtaskUpdate,
    Task,
    TaskCreate,
    TaskMove,
    TaskRead,
    TaskUpdate,
    utcnow,
)
from ..ordering import apply_order, reindex, tasks_in
from .common import SessionDep, done_column, get_or_404, tasks_read

router = APIRouter(prefix="/api", tags=["board"])


def _columns(session: Session) -> list[BoardColumn]:
    return list(session.exec(select(BoardColumn).order_by(col(BoardColumn.position), col(BoardColumn.id))))


def _place(session: Session, task: Task, column: BoardColumn, index: int | None = None) -> None:
    """Put a task into a column at `index` (end if None), keeping done_at in sync."""
    old_column_id = task.column_id
    siblings = tasks_in(session, column.id, exclude=task.id)  # type: ignore[arg-type]
    index = len(siblings) if index is None else min(index, len(siblings))
    siblings.insert(index, task)

    task.column_id = column.id
    if column.is_done and task.done_at is None:
        task.done_at = utcnow()
    elif not column.is_done:
        task.done_at = None

    reindex(siblings, session)
    session.add(task)
    if old_column_id is not None and old_column_id != column.id:
        reindex(tasks_in(session, old_column_id, exclude=task.id), session)


# ---------- board ----------


@router.get("/board", response_model=BoardRead)
def get_board(session: SessionDep):
    archive_stale_done(session)
    tasks = session.exec(
        select(Task).where(col(Task.archived_at).is_(None)).order_by(col(Task.position), col(Task.id))
    ).all()
    return BoardRead(
        columns=[ColumnRead.model_validate(c, from_attributes=True) for c in _columns(session)],
        tasks=tasks_read(session, tasks),
    )


# ---------- columns ----------


@router.post("/columns", response_model=ColumnRead, status_code=201)
def create_column(body: ColumnCreate, session: SessionDep):
    cols = _columns(session)
    # New columns go just before the done column, which is where work usually happens.
    done_idx = next((i for i, c in enumerate(cols) if c.is_done), len(cols))
    column = BoardColumn(name=body.name)
    cols.insert(done_idx, column)
    session.add(column)
    reindex(cols, session)
    session.commit()
    session.refresh(column)
    return column


@router.patch("/columns/{column_id}", response_model=ColumnRead)
def update_column(column_id: int, body: ColumnUpdate, session: SessionDep):
    column = get_or_404(session, BoardColumn, column_id)
    if body.name is not None:
        column.name = body.name
    if body.is_done and not column.is_done:
        if old := done_column(session):
            old.is_done = False
            session.add(old)
            for t in tasks_in(session, old.id):  # type: ignore[arg-type]
                t.done_at = None
                session.add(t)
        column.is_done = True
        now = utcnow()
        for t in tasks_in(session, column.id):  # type: ignore[arg-type]
            t.done_at = t.done_at or now
            session.add(t)
    session.add(column)
    session.commit()
    session.refresh(column)
    return column


@router.delete("/columns/{column_id}", status_code=204)
def delete_column(column_id: int, session: SessionDep):
    column = get_or_404(session, BoardColumn, column_id)
    if column.is_done:
        raise HTTPException(409, "Pick another column as Done before deleting this one.")
    others = [c for c in _columns(session) if c.id != column.id]
    if not others:
        raise HTTPException(409, "A board needs at least one column.")
    target = next((c for c in others if not c.is_done), others[0])
    for t in tasks_in(session, column.id):  # type: ignore[arg-type]
        _place(session, t, target)
    session.flush()
    session.delete(column)
    reindex(others, session)
    session.commit()


@router.put("/columns/order", response_model=list[ColumnRead])
def reorder_columns(body: Order, session: SessionDep):
    ordered = apply_order(_columns(session), body.ids)
    reindex(ordered, session)
    session.commit()
    return ordered


# ---------- tasks ----------


@router.post("/tasks", response_model=TaskRead, status_code=201)
def create_task(body: TaskCreate, session: SessionDep):
    column = get_or_404(session, BoardColumn, body.column_id)
    task = Task(title=body.title, description=body.description, due_date=body.due_date)
    _place(session, task, column)
    session.commit()
    session.refresh(task)
    return tasks_read(session, [task])[0]


@router.patch("/tasks/{task_id}", response_model=TaskRead)
def update_task(task_id: int, body: TaskUpdate, session: SessionDep):
    task = get_or_404(session, Task, task_id)
    data = body.model_dump(exclude_unset=True)  # due_date may be explicitly null (cleared)
    if "title" in data and data["title"] is None:
        raise HTTPException(422, "title cannot be empty")
    if "description" in data and data["description"] is None:
        data["description"] = ""
    task.sqlmodel_update(data)
    session.add(task)
    session.commit()
    session.refresh(task)
    return tasks_read(session, [task])[0]


@router.post("/tasks/{task_id}/move", response_model=TaskRead)
def move_task(task_id: int, body: TaskMove, session: SessionDep):
    task = get_or_404(session, Task, task_id)
    if task.archived_at is not None:
        raise HTTPException(409, "Restore the task before moving it.")
    _place(session, task, get_or_404(session, BoardColumn, body.column_id), body.index)
    session.commit()
    session.refresh(task)
    return tasks_read(session, [task])[0]


@router.post("/tasks/{task_id}/restore", response_model=TaskRead)
def restore_task(task_id: int, session: SessionDep):
    task = get_or_404(session, Task, task_id)
    cols = _columns(session)
    target = next((c for c in cols if not c.is_done), cols[0])
    task.archived_at = None
    task.done_at = None
    task.column_id = None
    _place(session, task, target, 0)
    session.commit()
    session.refresh(task)
    return tasks_read(session, [task])[0]


@router.delete("/tasks/{task_id}", status_code=204)
def delete_task(task_id: int, session: SessionDep):
    task = get_or_404(session, Task, task_id)
    for a in session.exec(select(Attachment).where(Attachment.task_id == task_id)):
        _remove_file(a)
        session.delete(a)
    for s in session.exec(select(Subtask).where(Subtask.task_id == task_id)):
        session.delete(s)
    column_id = task.column_id
    session.delete(task)
    session.flush()
    if column_id is not None:
        reindex(tasks_in(session, column_id), session)
    session.commit()


# ---------- subtasks ----------


def _subtasks(session: Session, task_id: int) -> list[Subtask]:
    return list(
        session.exec(
            select(Subtask).where(Subtask.task_id == task_id).order_by(col(Subtask.position), col(Subtask.id))
        )
    )


@router.post("/tasks/{task_id}/subtasks", response_model=SubtaskRead, status_code=201)
def add_subtask(task_id: int, body: SubtaskCreate, session: SessionDep):
    get_or_404(session, Task, task_id)
    step = Subtask(task_id=task_id, text=body.text, position=len(_subtasks(session, task_id)))
    session.add(step)
    session.commit()
    session.refresh(step)
    return step


@router.patch("/subtasks/{subtask_id}", response_model=SubtaskRead)
def update_subtask(subtask_id: int, body: SubtaskUpdate, session: SessionDep):
    step = get_or_404(session, Subtask, subtask_id)
    for key, value in body.model_dump(exclude_unset=True, exclude_none=True).items():
        setattr(step, key, value)
    session.add(step)
    session.commit()
    session.refresh(step)
    return step


@router.delete("/subtasks/{subtask_id}", status_code=204)
def delete_subtask(subtask_id: int, session: SessionDep):
    step = get_or_404(session, Subtask, subtask_id)
    task_id = step.task_id
    session.delete(step)
    session.flush()
    reindex(_subtasks(session, task_id), session)
    session.commit()


@router.put("/tasks/{task_id}/subtasks/order", response_model=list[SubtaskRead])
def reorder_subtasks(task_id: int, body: Order, session: SessionDep):
    get_or_404(session, Task, task_id)
    steps = apply_order(_subtasks(session, task_id), body.ids)
    reindex(steps, session)
    session.commit()
    return steps


# ---------- attachments ----------


def _safe_name(name: str) -> str:
    name = re.sub(r"[^\w.\- ]+", "_", name).strip(" .") or "file"
    return name[:120]


def _remove_file(a: Attachment) -> None:
    (config.attachments_dir() / a.stored_name).unlink(missing_ok=True)


@router.post("/tasks/{task_id}/attachments", response_model=list[AttachmentRead], status_code=201)
async def upload_attachments(task_id: int, files: list[UploadFile], session: SessionDep):
    get_or_404(session, Task, task_id)
    written: list[str] = []  # stored names on disk, removed again if anything fails
    created: list[Attachment] = []
    try:
        for upload in files:
            filename = _safe_name(upload.filename or "file")
            stored = f"{uuid.uuid4().hex}_{filename}"
            written.append(stored)
            size = 0
            with (config.attachments_dir() / stored).open("wb") as out:
                while chunk := await upload.read(1024 * 1024):
                    size += len(chunk)
                    if size > config.MAX_ATTACHMENT_BYTES:
                        raise HTTPException(413, f"{filename} is larger than 25 MB.")
                    out.write(chunk)
            created.append(
                Attachment(
                    task_id=task_id,
                    filename=filename,
                    stored_name=stored,
                    content_type=upload.content_type or "application/octet-stream",
                    size=size,
                )
            )
        session.add_all(created)
        session.commit()
    except BaseException:
        session.rollback()
        for stored in written:
            (config.attachments_dir() / stored).unlink(missing_ok=True)
        raise
    for a in created:
        session.refresh(a)
    return created


@router.get("/attachments/{attachment_id}")
def download_attachment(attachment_id: int, session: SessionDep):
    a = get_or_404(session, Attachment, attachment_id)
    path = config.attachments_dir() / a.stored_name
    if not path.is_file():
        raise HTTPException(404, "File is missing on disk.")
    # Only preview types that can't run script in our origin; everything else downloads.
    inline = a.content_type.startswith(("image/", "video/", "audio/")) and a.content_type != "image/svg+xml"
    inline = inline or a.content_type in ("application/pdf", "text/plain")
    return FileResponse(
        path,
        media_type=a.content_type if inline else "application/octet-stream",
        filename=a.filename,
        content_disposition_type="inline" if inline else "attachment",
        headers={"X-Content-Type-Options": "nosniff"},
    )


@router.delete("/attachments/{attachment_id}", status_code=204)
def delete_attachment(attachment_id: int, session: SessionDep):
    a = get_or_404(session, Attachment, attachment_id)
    _remove_file(a)
    session.delete(a)
    session.commit()
