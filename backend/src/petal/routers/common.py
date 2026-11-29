"""Helpers shared by the routers."""

from collections.abc import Sequence
from typing import Annotated, TypeVar

from fastapi import Depends, HTTPException
from sqlmodel import Session, SQLModel, col, select

from ..db import get_session
from ..models import (
    Attachment,
    AttachmentRead,
    BoardColumn,
    Subtask,
    SubtaskItem,
    SubtaskItemRead,
    SubtaskRead,
    Tag,
    TagRead,
    Task,
    TaskRead,
    TaskTag,
)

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
    """Serialize tasks with their attachments, subtasks (and their checklists) and tags,
    in one extra query each."""
    ids = [t.id for t in tasks]
    files: dict[int, list[AttachmentRead]] = {i: [] for i in ids}  # type: ignore[misc]
    steps: dict[int, list[SubtaskRead]] = {i: [] for i in ids}  # type: ignore[misc]
    tags: dict[int, list[TagRead]] = {i: [] for i in ids}  # type: ignore[misc]
    if ids:
        for a in session.exec(
            select(Attachment).where(col(Attachment.task_id).in_(ids)).order_by(col(Attachment.id))
        ):
            files[a.task_id].append(AttachmentRead.model_validate(a, from_attributes=True))
        subtasks = session.exec(
            select(Subtask).where(col(Subtask.task_id).in_(ids)).order_by(col(Subtask.position), col(Subtask.id))
        ).all()
        items: dict[int, list[SubtaskItemRead]] = {s.id: [] for s in subtasks}  # type: ignore[misc]
        if items:
            for item in session.exec(
                select(SubtaskItem)
                .where(col(SubtaskItem.subtask_id).in_(list(items)))
                .order_by(col(SubtaskItem.position), col(SubtaskItem.id))
            ):
                items[item.subtask_id].append(SubtaskItemRead.model_validate(item, from_attributes=True))
        for s in subtasks:
            steps[s.task_id].append(
                SubtaskRead.model_validate(s, from_attributes=True, update={"items": items[s.id]})  # type: ignore[index]
            )
        for task_id, tag in session.exec(
            select(TaskTag.task_id, Tag)
            .join(Tag, col(Tag.id) == col(TaskTag.tag_id))
            .where(col(TaskTag.task_id).in_(ids))
            .order_by(col(Tag.position), col(Tag.id))
        ):
            tags[task_id].append(TagRead.model_validate(tag, from_attributes=True))
    return [
        TaskRead.model_validate(
            t,
            from_attributes=True,
            update={"attachments": files[t.id], "subtasks": steps[t.id], "tags": tags[t.id]},  # type: ignore[index]
        )
        for t in tasks
    ]
