def test_todo_lifecycle(client):
    a = client.post("/api/todos", json={"text": " buy flowers "}).json()
    b = client.post("/api/todos", json={"text": "call mum"}).json()
    assert a["text"] == "buy flowers" and (a["position"], b["position"]) == (0, 1)

    client.put("/api/todos/order", json={"ids": [b["id"], a["id"]]})
    assert [t["id"] for t in client.get("/api/todos").json()] == [b["id"], a["id"]]

    client.patch(f"/api/todos/{a['id']}", json={"text": "buy peonies"})
    done = client.patch(f"/api/todos/{b['id']}", json={"done": True}).json()
    assert done["done_at"] is not None
    assert [t["text"] for t in client.get("/api/todos").json()] == ["buy peonies"]
    assert [t["id"] for t in client.get("/api/archive").json()["todos"]] == [b["id"]]

    client.patch(f"/api/todos/{b['id']}", json={"done": False})
    assert [t["id"] for t in client.get("/api/todos").json()] == [a["id"], b["id"]]

    assert client.delete(f"/api/todos/{a['id']}").status_code == 204
    assert client.patch(f"/api/todos/{a['id']}", json={"done": True}).status_code == 404


def test_blank_todo_rejected(client):
    assert client.post("/api/todos", json={"text": ""}).status_code == 422
