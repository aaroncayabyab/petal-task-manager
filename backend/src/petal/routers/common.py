"""Helpers shared by the routers."""

from collections.abc import Sequence
from typing import Annotated, TypeVar

from fastapi import Depends, HTTPException
from sqlmodel import Session, SQLModel, col, select

from ..db import get_session
from ..models import Attachment, AttachmentRead, BoardColumn, Task, TaskRead

SessionDep = Annotated[Session, Depends(get_session)]

M = TypeVar("M", bound=SQLModel)


def get_or_404(session: Session, model: type[M], id: int) -> M:
    obj = session.get(model, id)
    if obj is None:
        raise HTTPException(404, f"{model.__name__} {id} not found")
    return obj


def done_column(session: Session) -> BoardColumn | None:
    return session.exec(select(BoardColumn).where(BoardColumn.is_done)).first()


def tasks_read(session: Session, tasks: Sequence[Task]) -> list[TaskRead]:
    """Serialize tasks with their attachments in a single extra query."""
    ids = [t.id for t in tasks]
    by_task: dict[int, list[AttachmentRead]] = {i: [] for i in ids}  # type: ignore[misc]
    if ids:
        rows = session.exec(
            select(Attachment).where(col(Attachment.task_id).in_(ids)).order_by(col(Attachment.id))
        )
        for a in rows:
            by_task[a.task_id].append(AttachmentRead.model_validate(a, from_attributes=True))
    return [
        TaskRead.model_validate(t, from_attributes=True, update={"attachments": by_task[t.id]})  # type: ignore[index]
        for t in tasks
    ]
