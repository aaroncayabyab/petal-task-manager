"""Helpers shared by the routers."""

from collections.abc import Sequence
from typing import Annotated, TypeVar

from fastapi import Depends, HTTPException
from sqlmodel import Session, SQLModel, col, select

from ..db import get_session
from ..models import Attachment, AttachmentRead, BoardColumn, Subtask, SubtaskRead, Task, TaskRead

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
    """Serialize tasks with their attachments and subtasks (one extra query each)."""
    ids = [t.id for t in tasks]
    files: dict[int, list[AttachmentRead]] = {i: [] for i in ids}  # type: ignore[misc]
    steps: dict[int, list[SubtaskRead]] = {i: [] for i in ids}  # type: ignore[misc]
    if ids:
        for a in session.exec(
            select(Attachment).where(col(Attachment.task_id).in_(ids)).order_by(col(Attachment.id))
        ):
            files[a.task_id].append(AttachmentRead.model_validate(a, from_attributes=True))
        for s in session.exec(
            select(Subtask).where(col(Subtask.task_id).in_(ids)).order_by(col(Subtask.position), col(Subtask.id))
        ):
            steps[s.task_id].append(SubtaskRead.model_validate(s, from_attributes=True))
    return [
        TaskRead.model_validate(
            t, from_attributes=True, update={"attachments": files[t.id], "subtasks": steps[t.id]}  # type: ignore[index]
        )
        for t in tasks
    ]
