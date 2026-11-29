from .conftest import col_id


def _task(client, board, title="Plan trip", due=None):
    body = {"title": title, "column_id": col_id(board, "Not Started")}
    if due:
        body["due_date"] = due
    return client.post("/api/tasks", json=body).json()


def test_create_rename_recolour_delete(client, board):
    work = client.post("/api/tags", json={"name": "Work"}).json()
    home = client.post("/api/tags", json={"name": "Home", "color": "#aabbcc"}).json()
    assert work["color"].startswith("#") and home["color"] == "#aabbcc"
    assert (work["position"], home["position"]) == (0, 1)
    # Same name (any case) returns the existing tag instead of a duplicate.
    assert client.post("/api/tags", json={"name": "work"}).json()["id"] == work["id"]

    assert client.patch(f"/api/tags/{work['id']}", json={"name": "Job", "color": "#112233"}).json() == {
        **work, "name": "Job", "color": "#112233"
    }
    assert client.patch(f"/api/tags/{work['id']}", json={"name": "HOME"}).status_code == 409
    assert client.patch(f"/api/tags/{work['id']}", json={"color": "red"}).status_code == 422
    assert client.post("/api/tags", json={"name": "  "}).status_code == 422

    assert client.delete(f"/api/tags/{work['id']}").status_code == 204
    assert [(t["name"], t["position"]) for t in client.get("/api/tags").json()] == [("Home", 0)]


def test_assign_and_board_includes_tags(client, board):
    task = _task(client, board)
    a = client.post("/api/tags", json={"name": "A"}).json()
    b = client.post("/api/tags", json={"name": "B"}).json()
    out = client.put(f"/api/tasks/{task['id']}/tags", json={"ids": [b["id"], a["id"], 999]}).json()
    assert [t["name"] for t in out["tags"]] == ["A", "B"]  # tag order, unknown ids ignored

    data = client.get("/api/board").json()
    assert [t["name"] for t in data["tags"]] == ["A", "B"]
    assert [t["id"] for t in data["tasks"][0]["tags"]] == [a["id"], b["id"]]

    client.put(f"/api/tasks/{task['id']}/tags", json={"ids": [a["id"]]})
    client.delete(f"/api/tags/{a['id']}")
    assert client.get("/api/board").json()["tasks"][0]["tags"] == []

    # Deleting a tagged task, then reset, leaves nothing behind.
    client.put(f"/api/tasks/{task['id']}/tags", json={"ids": [b["id"]]})
    assert client.delete(f"/api/tasks/{task['id']}").status_code == 204
    assert client.post("/api/reset").status_code == 204
    assert client.get("/api/tags").json() == []


def test_working_columns_sort_by_due_date(client, board):
    undated_a = _task(client, board, "a")
    undated_b = _task(client, board, "b")
    later = _task(client, board, "later", "2030-05-02")
    sooner = _task(client, board, "sooner", "2030-05-01")

    def order():
        tasks = client.get("/api/board").json()["tasks"]
        return [t["title"] for t in sorted(tasks, key=lambda t: t["position"])]

    assert order() == ["sooner", "later", "a", "b"]
    # Undated tasks can still be rearranged among themselves (index counts in board order).
    client.post(f"/api/tasks/{undated_b['id']}/move", json={"column_id": col_id(board, "Not Started"), "index": 2})
    assert order() == ["sooner", "later", "b", "a"]
    # A dated task can't be dragged out of its date slot…
    client.post(f"/api/tasks/{later['id']}/move", json={"column_id": col_id(board, "Not Started"), "index": 3})
    assert order() == ["sooner", "later", "b", "a"]
    # …and giving or clearing a date re-sorts the column.
    client.patch(f"/api/tasks/{undated_a['id']}", json={"due_date": "2030-04-01"})
    assert order() == ["a", "sooner", "later", "b"]
    client.patch(f"/api/tasks/{sooner['id']}", json={"due_date": None})
    assert order()[:2] == ["a", "later"]


def test_done_column_keeps_drop_order(client, board):
    done = col_id(board, "Done")
    x = _task(client, board, "x", "2030-01-02")
    y = _task(client, board, "y", "2030-01-01")
    client.post(f"/api/tasks/{x['id']}/move", json={"column_id": done, "index": 0})
    client.post(f"/api/tasks/{y['id']}/move", json={"column_id": done, "index": 1})
    tasks = [t for t in client.get("/api/board").json()["tasks"] if t["column_id"] == done]
    assert [t["title"] for t in sorted(tasks, key=lambda t: t["position"])] == ["x", "y"]


def test_column_colour(client, board):
    cid = col_id(board, "In Progress")
    assert client.patch(f"/api/columns/{cid}", json={"color": "#ff8800"}).json()["color"] == "#ff8800"
    assert client.patch(f"/api/columns/{cid}", json={"name": "Doing"}).json()["color"] == "#ff8800"
    assert client.patch(f"/api/columns/{cid}", json={"color": None}).json()["color"] is None
    assert client.patch(f"/api/columns/{cid}", json={"color": "orange"}).status_code == 422
