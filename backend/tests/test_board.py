from datetime import timedelta

from sqlmodel import Session

from petal.db import archive_stale_done, get_engine
from petal.models import Task, utcnow

from .conftest import col_id


def test_default_columns(board):
    assert [(c["name"], c["is_done"]) for c in board["columns"]] == [
        ("Not Started", False), ("In Progress", False), ("Done", True)]


def test_move_tracks_done_and_order(client, board):
    ns, done = col_id(board, "Not Started"), col_id(board, "Done")
    ids = [client.post("/api/tasks", json={"title": f"t{i}", "column_id": ns}).json()["id"] for i in range(3)]

    moved = client.post(f"/api/tasks/{ids[2]}/move", json={"column_id": ns, "index": 0}).json()
    assert moved["position"] == 0
    tasks = {t["id"]: t for t in client.get("/api/board").json()["tasks"]}
    assert [tasks[i]["position"] for i in ids] == [1, 2, 0]

    moved = client.post(f"/api/tasks/{ids[0]}/move", json={"column_id": done, "index": 0}).json()
    assert moved["done_at"] is not None
    back = client.post(f"/api/tasks/{ids[0]}/move", json={"column_id": ns, "index": 99}).json()
    assert back["done_at"] is None and back["position"] == 2


def test_done_tasks_archive_after_24h(client, board):
    done = col_id(board, "Done")
    tid = client.post("/api/tasks", json={"title": "ship", "column_id": done}).json()["id"]
    with Session(get_engine()) as s:
        assert archive_stale_done(s) == 0
        t = s.get(Task, tid)
        t.done_at = utcnow() - timedelta(hours=25)
        s.add(t)
        s.commit()
    assert client.get("/api/board").json()["tasks"] == []
    archived = client.get("/api/archive").json()["tasks"]
    assert [t["id"] for t in archived] == [tid]

    restored = client.post(f"/api/tasks/{tid}/restore").json()
    assert restored["archived_at"] is None and restored["column_id"] == col_id(board, "Not Started")


def test_columns_edit(client, board):
    ns, done = col_id(board, "Not Started"), col_id(board, "Done")
    review = client.post("/api/columns", json={"name": "Review"}).json()
    names = [c["name"] for c in client.get("/api/board").json()["columns"]]
    assert names == ["Not Started", "In Progress", "Review", "Done"]

    assert client.delete(f"/api/columns/{done}").status_code == 409  # Done always stays
    tid = client.post("/api/tasks", json={"title": "x", "column_id": review["id"]}).json()["id"]

    # The done column can't be swapped: an old client's is_done is ignored.
    assert client.patch(f"/api/columns/{review['id']}", json={"is_done": True}).status_code == 200
    b = client.get("/api/board").json()
    assert [c["name"] for c in b["columns"] if c["is_done"]] == ["Done"]
    assert next(t for t in b["tasks"] if t["id"] == tid)["done_at"] is None
    assert client.patch(f"/api/columns/{done}", json={"name": "Finished"}).json()["is_done"] is True

    # Deleting a working column moves its tasks to the first other working column.
    assert client.delete(f"/api/columns/{review['id']}").status_code == 204
    b = client.get("/api/board").json()
    assert next(t for t in b["tasks"] if t["id"] == tid)["column_id"] == ns


def test_task_edit_and_attachments(client, board, tmp_path):
    ns = col_id(board, "Not Started")
    tid = client.post("/api/tasks", json={"title": "trip", "column_id": ns, "due_date": "2026-12-01"}).json()["id"]
    t = client.patch(f"/api/tasks/{tid}", json={"description": "pack", "due_date": None}).json()
    assert t["description"] == "pack" and t["due_date"] is None and t["title"] == "trip"

    r = client.post(f"/api/tasks/{tid}/attachments",
                    files=[("files", ("../list.txt", b"sunscreen", "text/plain")),
                           ("files", ("page.html", b"<script>", "text/html"))])
    assert r.status_code == 201
    txt, html = r.json()
    assert txt["filename"] == "_list.txt" and txt["size"] == 9
    assert client.get(f"/api/attachments/{txt['id']}").content == b"sunscreen"
    assert client.get(f"/api/attachments/{html['id']}").headers["content-disposition"].startswith("attachment")
    assert len(client.get("/api/board").json()["tasks"][0]["attachments"]) == 2

    assert client.delete(f"/api/tasks/{tid}").status_code == 204
    assert list((tmp_path / "attachments").iterdir()) == []


def test_blank_names_rejected(client, board):
    ns = col_id(board, "Not Started")
    assert client.post("/api/todos", json={"text": "   "}).status_code == 422
    assert client.post("/api/columns", json={"name": " "}).status_code == 422
    assert client.post("/api/tasks", json={"title": "  ", "column_id": ns}).status_code == 422
    tid = client.post("/api/tasks", json={"title": " ok ", "column_id": ns}).json()["id"]
    assert client.patch(f"/api/tasks/{tid}", json={"title": "  "}).status_code == 422
    assert client.patch(f"/api/columns/{ns}", json={"name": ""}).status_code == 422
    assert client.get("/api/board").json()["tasks"][0]["title"] == "ok"


def test_archive_keeps_positions_dense(client, board):
    done = col_id(board, "Done")
    ids = [client.post("/api/tasks", json={"title": f"d{i}", "column_id": done}).json()["id"] for i in range(3)]
    with Session(get_engine()) as s:
        t = s.get(Task, ids[1])  # the middle card goes stale
        t.done_at = utcnow() - timedelta(hours=30)
        s.add(t)
        s.commit()
    left = [t for t in client.get("/api/board").json()["tasks"] if t["column_id"] == done]
    assert sorted(t["position"] for t in left) == [0, 1]


def test_oversized_upload_leaves_no_files(client, board, tmp_path, monkeypatch):
    from petal import config

    monkeypatch.setattr(config, "MAX_ATTACHMENT_BYTES", 10)
    tid = client.post("/api/tasks", json={"title": "x", "column_id": col_id(board, "Not Started")}).json()["id"]
    r = client.post(f"/api/tasks/{tid}/attachments",
                    files=[("files", ("a.txt", b"small", "text/plain")), ("files", ("b.txt", b"x" * 50, "text/plain"))])
    assert r.status_code == 413
    assert list((tmp_path / "attachments").iterdir()) == []
    assert client.get("/api/board").json()["tasks"][0]["attachments"] == []


def test_archive_now_from_done(client, board):
    done = col_id(board, "Done")
    a = client.post("/api/tasks", json={"title": "a", "column_id": col_id(board, "Not Started")}).json()
    # Only tasks in Done can skip the wait.
    assert client.post(f"/api/tasks/{a['id']}/archive").status_code == 409
    b = client.post("/api/tasks", json={"title": "b", "column_id": done}).json()
    client.post(f"/api/tasks/{a['id']}/move", json={"column_id": done, "index": 0})
    out = client.post(f"/api/tasks/{a['id']}/archive").json()
    assert out["archived_at"] and out["done_at"] and out["column_id"] is None
    left = [t for t in client.get("/api/board").json()["tasks"] if t["column_id"] == done]
    assert [(t["id"], t["position"]) for t in left] == [(b["id"], 0)]
    assert [t["id"] for t in client.get("/api/archive").json()["tasks"]] == [a["id"]]
    assert client.post(f"/api/tasks/{a['id']}/archive").status_code == 200  # already archived: no-op
    assert client.post("/api/tasks/999/archive").status_code == 404
