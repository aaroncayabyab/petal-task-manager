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


def _items(client, task_id, subtask_id):
    step = next(s for s in _board_task(client, task_id)["subtasks"] if s["id"] == subtask_id)
    return step


def test_checklist_drives_subtask_done(client, board):
    task = _task(client, board)
    step = client.post(f"/api/tasks/{task['id']}/subtasks", json={"text": "Pack"}).json()
    assert step["items"] == []
    a = client.post(f"/api/subtasks/{step['id']}/items", json={"text": "Socks"}).json()
    b = client.post(f"/api/subtasks/{step['id']}/items", json={"text": "Charger"}).json()
    assert (a["position"], b["position"]) == (0, 1)

    client.patch(f"/api/subtask-items/{a['id']}", json={"done": True})
    assert _items(client, task["id"], step["id"])["done"] is False
    client.patch(f"/api/subtask-items/{b['id']}", json={"done": True})
    assert _items(client, task["id"], step["id"])["done"] is True  # the last tick ticks the subtask

    client.patch(f"/api/subtask-items/{a['id']}", json={"done": False})
    assert _items(client, task["id"], step["id"])["done"] is False

    # Ticking the subtask by hand ticks every item; unticking clears them.
    out = client.patch(f"/api/subtasks/{step['id']}", json={"done": True}).json()
    assert [i["done"] for i in out["items"]] == [True, True]
    out = client.patch(f"/api/subtasks/{step['id']}", json={"done": False}).json()
    assert [i["done"] for i in out["items"]] == [False, False]

    # Adding an item to a finished subtask reopens it; deleting the only open one closes it.
    client.patch(f"/api/subtasks/{step['id']}", json={"done": True})
    c = client.post(f"/api/subtasks/{step['id']}/items", json={"text": "Hat"}).json()
    assert _items(client, task["id"], step["id"])["done"] is False
    assert client.patch(f"/api/subtask-items/{c['id']}", json={"text": "Sun hat"}).json()["text"] == "Sun hat"
    assert client.delete(f"/api/subtask-items/{c['id']}").status_code == 204
    left = _items(client, task["id"], step["id"])
    assert left["done"] is True and [i["position"] for i in left["items"]] == [0, 1]


def test_checklists_go_with_their_subtask_and_task(client, board):
    task = _task(client, board)
    step = client.post(f"/api/tasks/{task['id']}/subtasks", json={"text": "Pack"}).json()
    item = client.post(f"/api/subtasks/{step['id']}/items", json={"text": "Socks"}).json()
    assert client.post(f"/api/subtasks/{step['id']}/items", json={"text": " "}).status_code == 422
    assert client.post("/api/subtasks/999/items", json={"text": "x"}).status_code == 404
    assert client.delete(f"/api/subtasks/{step['id']}").status_code == 204
    assert client.patch(f"/api/subtask-items/{item['id']}", json={"done": True}).status_code == 404

    step = client.post(f"/api/tasks/{task['id']}/subtasks", json={"text": "Again"}).json()
    item = client.post(f"/api/subtasks/{step['id']}/items", json={"text": "Socks"}).json()
    assert client.delete(f"/api/tasks/{task['id']}").status_code == 204
    assert client.patch(f"/api/subtask-items/{item['id']}", json={"done": True}).status_code == 404
