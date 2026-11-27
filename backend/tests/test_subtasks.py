from .conftest import col_id


def _task(client, board, title="Plan trip"):
    return client.post("/api/tasks", json={"title": title, "column_id": col_id(board, "Not Started")}).json()


def _board_task(client, task_id):
    return next(t for t in client.get("/api/board").json()["tasks"] if t["id"] == task_id)


def test_subtasks_are_optional(client, board):
    assert _task(client, board)["subtasks"] == []


def test_add_check_edit_reorder_delete(client, board):
    task = _task(client, board)
    a = client.post(f"/api/tasks/{task['id']}/subtasks", json={"text": "Book flights"}).json()
    b = client.post(f"/api/tasks/{task['id']}/subtasks", json={"text": "Pack"}).json()
    assert (a["position"], b["position"], a["done"]) == (0, 1, False)

    assert client.patch(f"/api/subtasks/{a['id']}", json={"done": True}).json()["done"] is True
    assert client.patch(f"/api/subtasks/{b['id']}", json={"text": "Pack light"}).json()["text"] == "Pack light"
    assert [s["text"] for s in _board_task(client, task["id"])["subtasks"]] == ["Book flights", "Pack light"]

    client.put(f"/api/tasks/{task['id']}/subtasks/order", json={"ids": [b["id"], a["id"]]})
    assert [s["id"] for s in _board_task(client, task["id"])["subtasks"]] == [b["id"], a["id"]]

    assert client.delete(f"/api/subtasks/{b['id']}").status_code == 204
    left = _board_task(client, task["id"])["subtasks"]
    assert [(s["id"], s["position"]) for s in left] == [(a["id"], 0)]


def test_validation_and_missing(client, board):
    task = _task(client, board)
    assert client.post(f"/api/tasks/{task['id']}/subtasks", json={"text": "   "}).status_code == 422
    assert client.post("/api/tasks/999/subtasks", json={"text": "x"}).status_code == 404
    assert client.patch("/api/subtasks/999", json={"done": True}).status_code == 404


def test_deleting_a_task_removes_its_subtasks(client, board):
    task = _task(client, board)
    other = _task(client, board, "Other")
    client.post(f"/api/tasks/{task['id']}/subtasks", json={"text": "gone"})
    keep = client.post(f"/api/tasks/{other['id']}/subtasks", json={"text": "kept"}).json()
    client.delete(f"/api/tasks/{task['id']}")
    assert client.patch(f"/api/subtasks/{keep['id']}", json={"done": True}).status_code == 200
    assert client.post("/api/reset").status_code in (200, 204)
    assert client.patch(f"/api/subtasks/{keep['id']}", json={"done": False}).status_code == 404
