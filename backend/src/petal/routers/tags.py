"""Tags: shared labels for board tasks, used to filter the board."""

from fastapi import APIRouter, HTTPException
from sqlmodel import Session, col, func, select

from ..models import Order, Tag, TagCreate, TagRead, TagUpdate, Task, TaskRead, TaskTag
from ..ordering import apply_order, reindex
from .common import SessionDep, get_or_404, tasks_read

router = APIRouter(prefix="/api", tags=["tags"])

# Soft colours that new tags take in turn when none is picked.
PALETTE = ["#f4a6b8", "#b9a7f0", "#9fd8b4", "#f7c08a", "#8ec5f0", "#f2d36b", "#e8a0d8", "#a8d8d0"]


def _tags(session: Session) -> list[Tag]:
    return list(session.exec(select(Tag).order_by(col(Tag.position), col(Tag.id))))


def all_tags(session: Session) -> list[TagRead]:
    return [TagRead.model_validate(t, from_attributes=True) for t in _tags(session)]


def _named(session: Session, name: str) -> Tag | None:
    return session.exec(select(Tag).where(func.lower(Tag.name) == name.lower())).first()


@router.get("/tags", response_model=list[TagRead])
def list_tags(session: SessionDep):
    return _tags(session)


@router.post("/tags", response_model=TagRead, status_code=201)
def create_tag(body: TagCreate, session: SessionDep):
    """Create a tag, or hand back the existing one with that name (ignoring case)."""
    if existing := _named(session, body.name):
        return existing
    count = len(_tags(session))
    tag = Tag(name=body.name, color=body.color or PALETTE[count % len(PALETTE)], position=count)
    session.add(tag)
    session.commit()
    session.refresh(tag)
    return tag


@router.patch("/tags/{tag_id}", response_model=TagRead)
def update_tag(tag_id: int, body: TagUpdate, session: SessionDep):
    tag = get_or_404(session, Tag, tag_id)
    if body.name is not None and body.name != tag.name:
        other = _named(session, body.name)
        if other is not None and other.id != tag.id:
            raise HTTPException(409, f"There's already a tag called {other.name}.")
        tag.name = body.name
    if body.color is not None:
        tag.color = body.color
    session.add(tag)
    session.commit()
    session.refresh(tag)
    return tag


@router.delete("/tags/{tag_id}", status_code=204)
def delete_tag(tag_id: int, session: SessionDep):
    """Delete a tag everywhere; the tasks themselves stay."""
    tag = get_or_404(session, Tag, tag_id)
    for link in session.exec(select(TaskTag).where(TaskTag.tag_id == tag_id)):
        session.delete(link)
    session.flush()  # links before the tag (no ORM relationships to order the deletes)
    session.delete(tag)
    reindex([t for t in _tags(session) if t.id != tag_id], session)
    session.commit()


@router.put("/tags/order", response_model=list[TagRead])
def reorder_tags(body: Order, session: SessionDep):
    ordered = apply_order(_tags(session), body.ids)
    reindex(ordered, session)
    session.commit()
    return ordered


@router.put("/tasks/{task_id}/tags", response_model=TaskRead)
def set_task_tags(task_id: int, body: Order, session: SessionDep):
    """Replace a task's tags with `ids` (unknown ids are ignored)."""
    task = get_or_404(session, Task, task_id)
    known = {t.id for t in _tags(session)}
    for link in session.exec(select(TaskTag).where(TaskTag.task_id == task_id)):
        session.delete(link)
    session.flush()
    session.add_all(TaskTag(task_id=task_id, tag_id=i) for i in {i for i in body.ids if i in known})
    session.commit()
    return tasks_read(session, [task])[0]
