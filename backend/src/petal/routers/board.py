"""Kanban: columns, tasks, moves, subtasks (and their checklists), attachments."""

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
    SubtaskItem,
    SubtaskItemCreate,
    SubtaskItemRead,
    SubtaskItemUpdate,
    SubtaskRead,
    SubtaskUpdate,
    Task,
    TaskCreate,
    TaskMove,
    TaskRead,
    TaskTag,
    TaskUpdate,
    utcnow,
)
from ..ordering import apply_order, by_due_date, reindex, tasks_in
from .common import SessionDep, get_or_404, tasks_read
from .tags import all_tags

router = APIRouter(prefix="/api", tags=["board"])


def _columns(session: Session) -> list[BoardColumn]:
    return list(session.exec(select(BoardColumn).order_by(col(BoardColumn.position), col(BoardColumn.id))))


def _place(session: Session, task: Task, column: BoardColumn, index: int | None = None) -> None:
    """Put a task into a column at `index` (end if None), keeping done_at in sync.

    Working columns keep dated tasks on top (see `by_due_date`), so there `index` only
    decides where an undated task goes among the undated ones. The done column keeps the
    order tasks were dropped in.
    """
    old_column_id = task.column_id
    siblings = tasks_in(session, column.id, exclude=task.id)  # type: ignore[arg-type]
    if not column.is_done:
        siblings = by_due_date(siblings)  # the order the client counted `index` in
    index = len(siblings) if index is None else min(index, len(siblings))
    siblings.insert(index, task)
    if not column.is_done:
        siblings = by_due_date(siblings)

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
        tags=all_tags(session),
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
    if "color" in body.model_fields_set:
        column.color = body.color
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
    if "due_date" in data and task.column_id is not None:
        column = session.get(BoardColumn, task.column_id)
        if column is not None and not column.is_done:
            reindex(by_due_date(tasks_in(session, column.id)), session)  # type: ignore[arg-type]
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


@router.post("/tasks/{task_id}/archive", response_model=TaskRead)
def archive_task(task_id: int, session: SessionDep):
    """Archive a finished task now, instead of after its day in the done column."""
    task = get_or_404(session, Task, task_id)
    if task.archived_at is not None:
        return tasks_read(session, [task])[0]
    column = session.get(BoardColumn, task.column_id) if task.column_id is not None else None
    if column is None or not column.is_done:
        raise HTTPException(409, "Only tasks in the Done column can be archived.")
    now = utcnow()
    task.done_at = task.done_at or now
    task.archived_at = now
    task.column_id = None
    session.add(task)
    session.flush()
    reindex(tasks_in(session, column.id), session)  # type: ignore[arg-type]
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
        _delete_subtask_items(session, s.id)  # type: ignore[arg-type]
        session.flush()  # no ORM relationships, so delete children before their parent
        session.delete(s)
    for link in session.exec(select(TaskTag).where(TaskTag.task_id == task_id)):
        session.delete(link)
    session.flush()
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
    if body.done is not None:  # ticking a subtask by hand ticks (or clears) its whole checklist
        for item in _items(session, subtask_id):
            item.done = body.done
            session.add(item)
    session.add(step)
    session.commit()
    session.refresh(step)
    return _subtask_read(session, step)


@router.delete("/subtasks/{subtask_id}", status_code=204)
def delete_subtask(subtask_id: int, session: SessionDep):
    step = get_or_404(session, Subtask, subtask_id)
    task_id = step.task_id
    _delete_subtask_items(session, subtask_id)
    session.flush()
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


# ---------- subtask checklists ----------
# A subtask with a checklist is done exactly when every item is: ticking the last item ticks
# the subtask, unticking (or adding) one clears it, and ticking the subtask ticks them all.


def _items(session: Session, subtask_id: int) -> list[SubtaskItem]:
    return list(
        session.exec(
            select(SubtaskItem)
            .where(SubtaskItem.subtask_id == subtask_id)
            .order_by(col(SubtaskItem.position), col(SubtaskItem.id))
        )
    )


def _delete_subtask_items(session: Session, subtask_id: int) -> None:
    for item in _items(session, subtask_id):
        session.delete(item)


def _subtask_read(session: Session, step: Subtask) -> SubtaskRead:
    items = [SubtaskItemRead.model_validate(i, from_attributes=True) for i in _items(session, step.id)]  # type: ignore[arg-type]
    return SubtaskRead.model_validate(step, from_attributes=True, update={"items": items})


def _sync_subtask_done(session: Session, subtask_id: int) -> None:
    """Make the subtask's tick follow its checklist (left alone once the checklist is empty)."""
    items = _items(session, subtask_id)
    step = session.get(Subtask, subtask_id)
    if items and step is not None:
        step.done = all(i.done for i in items)
        session.add(step)


@router.post("/subtasks/{subtask_id}/items", response_model=SubtaskItemRead, status_code=201)
def add_subtask_item(subtask_id: int, body: SubtaskItemCreate, session: SessionDep):
    get_or_404(session, Subtask, subtask_id)
    item = SubtaskItem(subtask_id=subtask_id, text=body.text, position=len(_items(session, subtask_id)))
    session.add(item)
    session.flush()
    _sync_subtask_done(session, subtask_id)
    session.commit()
    session.refresh(item)
    return item


@router.patch("/subtask-items/{item_id}", response_model=SubtaskItemRead)
def update_subtask_item(item_id: int, body: SubtaskItemUpdate, session: SessionDep):
    item = get_or_404(session, SubtaskItem, item_id)
    for key, value in body.model_dump(exclude_unset=True, exclude_none=True).items():
        setattr(item, key, value)
    session.add(item)
    session.flush()
    if body.done is not None:
        _sync_subtask_done(session, item.subtask_id)
    session.commit()
    session.refresh(item)
    return item


@router.delete("/subtask-items/{item_id}", status_code=204)
def delete_subtask_item(item_id: int, session: SessionDep):
    item = get_or_404(session, SubtaskItem, item_id)
    subtask_id = item.subtask_id
    session.delete(item)
    session.flush()
    reindex(_items(session, subtask_id), session)
    _sync_subtask_done(session, subtask_id)
    session.commit()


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
