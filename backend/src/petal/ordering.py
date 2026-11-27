"""Keeping `position` dense (0..n-1) for todos, columns and the tasks in each column."""

from collections.abc import Sequence
from typing import Protocol, TypeVar

from sqlmodel import Session, col, select

from .models import Task


class Positioned(Protocol):
    id: int | None
    position: int


P = TypeVar("P", bound=Positioned)


def reindex(items: Sequence[Positioned], session: Session) -> None:
    """Rewrite `position` as 0..n-1 in the given order."""
    for i, item in enumerate(items):
        if item.position != i:
            item.position = i
            session.add(item)


def apply_order(items: Sequence[P], ids: Sequence[int]) -> list[P]:
    """Order `items` by `ids`; anything the client didn't mention keeps its relative place at the end."""
    by_id = {item.id: item for item in items}
    ordered = [by_id.pop(i) for i in ids if i in by_id]
    return ordered + sorted(by_id.values(), key=lambda item: item.position)


def tasks_in(session: Session, column_id: int, exclude: int | None = None) -> list[Task]:
    """Live (unarchived) tasks of a column, in board order."""
    q = select(Task).where(Task.column_id == column_id, col(Task.archived_at).is_(None))
    if exclude is not None:
        q = q.where(Task.id != exclude)
    return list(session.exec(q.order_by(col(Task.position), col(Task.id))))
