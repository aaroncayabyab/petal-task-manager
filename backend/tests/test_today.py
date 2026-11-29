from .conftest import col_id


def test_today_summary(client, board):
    ns, done = col_id(board, "Not Started"), col_id(board, "Done")
    mk = lambda title, due, c=ns: client.post("/api/tasks", json={"title": title, "column_id": c, "due_date": due})
    mk("today", "2026-11-26"); mk("late", "2026-11-20"); mk("later", "2026-12-25"); mk("finished", "2026-11-26", done)
    client.post("/api/todos", json={"text": "water plants"})

    r = client.get("/api/today", params={"on": "2026-11-26"}).json()
    assert [t["title"] for t in r["due_today"]] == ["today"]
    assert [t["title"] for t in r["overdue"]] == ["late"]
    assert [t["text"] for t in r["todos"]] == ["water plants"]
    assert r["upcoming"] == []  # "later" is a month away


def test_settings(client):
    assert client.get("/api/settings").json() == {
        "name": "lovely", "theme": "blush", "accent_color": None, "mode": "system", "logo": "flower", "onboarded": False, "ui_language": "en", "cute": True, "dim_with_time": True,
        "focus_minutes": 25, "break_minutes": 5, "long_break_minutes": 15, "long_break_every": 4,
        "focus_auto_start": False, "focus_chime": True, "focus_notify": True, "focus_sound": "none", "focus_volume": 0.5,
        "reminders_enabled": True, "reminder_morning": "09:00", "reminder_evening": "18:00",
        "greeting_rotate": True, "greeting_language": "en", "greeting_today": None, "greeting_today_date": None,
    }
    assert client.patch("/api/settings", json={"name": "Aaron", "theme": "sage"}).json()["theme"] == "sage"
    assert client.patch("/api/settings", json={"theme": "neon"}).status_code == 422
    assert client.patch("/api/settings", json={"logo": "bunny"}).json()["logo"] == "bunny"
    assert client.patch("/api/settings", json={"logo": "dragon"}).status_code == 422


def test_custom_theme_colour(client):
    assert client.patch("/api/settings", json={"accent_color": "#3a5f8c"}).json()["accent_color"] == "#3a5f8c"
    assert client.patch("/api/settings", json={"accent_color": "navy"}).status_code == 422
    assert client.patch("/api/settings", json={"accent_color": "#12345"}).status_code == 422
    # Picking a preset clears the custom colour with an explicit null.
    body = client.patch("/api/settings", json={"theme": "navy", "accent_color": None}).json()
    assert (body["theme"], body["accent_color"]) == ("navy", None)


def test_serves_static_export(tmp_path, monkeypatch):
    from fastapi.testclient import TestClient

    from petal.db import get_engine
    from petal.main import create_app

    site = tmp_path / "site"
    (site / "board").mkdir(parents=True)
    (site / "index.html").write_text("home")
    (site / "board" / "index.html").write_text("board")
    (site / "404.html").write_text("missing")
    monkeypatch.setenv("PETAL_STATIC_DIR", str(site))
    monkeypatch.setenv("PETAL_DATA_DIR", str(tmp_path / "data"))
    get_engine.cache_clear()
    with TestClient(create_app()) as c:
        assert c.get("/").text == "home"
        assert c.get("/board/").text == "board"
        assert c.head("/board/").status_code == 200
        r = c.get("/nope")
        assert (r.status_code, r.text) == (404, "missing")
        assert c.get("/api/nope").status_code == 404
        assert c.get("/..%2F..%2Fetc/passwd").status_code == 404
    get_engine().dispose()
    get_engine.cache_clear()


def test_greeting_settings(client):
    r = client.patch("/api/settings", json={"greeting_today": "ko", "greeting_today_date": "2026-11-26"}).json()
    assert (r["greeting_today"], r["greeting_today_date"]) == ("ko", "2026-11-26")
    # Unrelated updates leave the override alone; an explicit null clears it.
    assert client.patch("/api/settings", json={"theme": "sage"}).json()["greeting_today"] == "ko"
    r = client.patch("/api/settings", json={"greeting_today": None, "greeting_today_date": None}).json()
    assert r["greeting_today"] is None
    # Non-nullable fields ignore null instead of erroring or blanking.
    assert client.patch("/api/settings", json={"name": None, "greeting_rotate": None}).json()["greeting_rotate"] is True
    assert client.patch("/api/settings", json={"greeting_language": "fr"}).status_code == 422
    assert client.patch("/api/settings", json={"ui_language": "ko"}).json()["ui_language"] == "ko"
    assert client.patch("/api/settings", json={"ui_language": "de"}).status_code == 422
    assert client.patch("/api/settings", json={"cute": False}).json()["cute"] is False
    assert client.patch("/api/settings", json={"name": "Val", "onboarded": True}).json()["onboarded"] is True


def test_migrates_old_settings_table(tmp_path, monkeypatch):
    """A database from before the greeting/onboarding columns keeps working."""
    import sqlite3

    from fastapi.testclient import TestClient

    from petal.db import get_engine
    from petal.main import create_app

    db = sqlite3.connect(tmp_path / "petal.db")
    # Includes a retired column: old databases keep it, unused.
    db.execute("CREATE TABLE settings (id INTEGER PRIMARY KEY, name VARCHAR, theme VARCHAR, mode VARCHAR, scene_mode VARCHAR)")
    db.execute("INSERT INTO settings VALUES (1, 'Val', 'peach', 'dark', 'cycle')")
    db.commit()
    db.close()
    monkeypatch.setenv("PETAL_DATA_DIR", str(tmp_path))
    get_engine.cache_clear()
    with TestClient(create_app()) as c:
        s = c.get("/api/settings").json()
        assert (s["name"], s["theme"], s["onboarded"], s["greeting_rotate"]) == ("Val", "peach", True, True)
        assert s["ui_language"] == "en"
        assert "scene_mode" not in s and s["cute"] is True
        assert s["logo"] == "flower"
    get_engine().dispose()
    get_engine.cache_clear()


def test_reset_clears_everything(client, tmp_path):
    cols = client.get("/api/board").json()["columns"]
    client.post("/api/todos", json={"text": "tea"})
    tid = client.post("/api/tasks", json={"title": "trip", "column_id": cols[0]["id"]}).json()["id"]
    client.post(f"/api/tasks/{tid}/attachments", files=[("files", ("a.txt", b"hi", "text/plain"))])
    client.patch(f"/api/columns/{cols[0]['id']}", json={"name": "Someday"})
    client.post("/api/columns", json={"name": "Extra"})
    client.patch("/api/settings", json={"name": "Val", "onboarded": True, "theme": "sage", "ui_language": "ko"})

    assert client.post("/api/reset").status_code == 204

    assert client.get("/api/todos").json() == []
    assert client.get("/api/archive").json() == {"todos": [], "tasks": []}
    board = client.get("/api/board").json()
    assert board["tasks"] == []
    assert [c["name"] for c in board["columns"]] == ["Not Started", "In Progress", "Done"]
    s = client.get("/api/settings").json()
    assert (s["name"], s["onboarded"], s["theme"], s["ui_language"]) == ("lovely", False, "blush", "en")
    assert list((tmp_path / "attachments").iterdir()) == []


def test_upcoming_week(client, board):
    ns, done = col_id(board, "Not Started"), col_id(board, "Done")
    mk = lambda title, due, c=ns: client.post("/api/tasks", json={"title": title, "column_id": c, "due_date": due})
    mk("today", "2026-11-27"); mk("in 3 days", "2026-11-30"); mk("tomorrow", "2026-11-28")
    mk("in 7 days", "2026-12-04"); mk("in 8 days", "2026-12-05"); mk("done soon", "2026-11-29", done)
    r = client.get("/api/today", params={"on": "2026-11-27"}).json()
    assert [t["title"] for t in r["upcoming"]] == ["tomorrow", "in 3 days", "in 7 days"]
    assert [t["title"] for t in r["due_today"]] == ["today"]
