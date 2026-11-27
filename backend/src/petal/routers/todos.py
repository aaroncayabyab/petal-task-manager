"""Scratchpad TODO list. Open items simply persist, so they carry over day to day."""

from fastapi import APIRouter
from sqlmodel import Session, col, func, select

from ..models import Order, Todo, TodoCreate, TodoRead, TodoUpdate, utcnow
from ..ordering import apply_order, reindex
from .common import SessionDep, get_or_404

router = APIRouter(prefix="/api/todos", tags=["todos"])


def open_todos(session: Session) -> list[Todo]:
    return list(
        session.exec(
            select(Todo).where(col(Todo.done_at).is_(None)).order_by(col(Todo.position), col(Todo.id))
        )
    )


def _next_position(session: Session) -> int:
    last = session.exec(select(func.max(Todo.position)).where(col(Todo.done_at).is_(None))).one()
    return 0 if last is None else last + 1


@router.get("", response_model=list[TodoRead])
def list_todos(session: SessionDep):
    return open_todos(session)


@router.post("", response_model=TodoRead, status_code=201)
def create_todo(body: TodoCreate, session: SessionDep):
    todo = Todo(text=body.text, position=_next_position(session))
    session.add(todo)
    session.commit()
    session.refresh(todo)
    return todo


@router.patch("/{todo_id}", response_model=TodoRead)
def update_todo(todo_id: int, body: TodoUpdate, session: SessionDep):
    todo = get_or_404(session, Todo, todo_id)
    if body.text is not None:
        todo.text = body.text
    if body.done is True and todo.done_at is None:
        todo.done_at = utcnow()
    elif body.done is False and todo.done_at is not None:
        # Restored from the archive: back to the bottom of the open list.
        todo.position = _next_position(session)
        todo.done_at = None
    session.add(todo)
    session.commit()
    session.refresh(todo)
    return todo


@router.delete("/{todo_id}", status_code=204)
def delete_todo(todo_id: int, session: SessionDep):
    session.delete(get_or_404(session, Todo, todo_id))
    session.commit()


@router.put("/order", response_model=list[TodoRead])
def reorder_todos(body: Order, session: SessionDep):
    ordered = apply_order(open_todos(session), body.ids)
    reindex(ordered, session)
    session.commit()
    return ordered
