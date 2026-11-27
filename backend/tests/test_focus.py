def test_focus_sessions_and_today(client):
    day = "2026-11-27"
    assert client.get("/api/focus/today", params={"on": day}).json() == {"date": day, "seconds": 0, "sessions": 0, "pomodoros": 0}
    r = client.post("/api/focus/sessions", json={"kind": "pomodoro", "seconds": 1500, "completed": True, "local_date": day, "intention": " Write intro "})
    assert r.status_code == 201 and r.json()["intention"] == "Write intro"
    client.post("/api/focus/sessions", json={"kind": "countup", "seconds": 600, "local_date": day})
    client.post("/api/focus/sessions", json={"kind": "pomodoro", "seconds": 300, "local_date": "2026-11-26"})
    assert client.get("/api/focus/today", params={"on": day}).json() == {"date": day, "seconds": 2100, "sessions": 2, "pomodoros": 1}
    assert client.post("/api/focus/sessions", json={"kind": "nap", "seconds": 5, "local_date": day}).status_code == 422
    assert client.post("/api/focus/sessions", json={"kind": "countup", "seconds": 0, "local_date": day}).status_code == 422


def test_focus_settings_bounds(client):
    r = client.patch("/api/settings", json={"focus_minutes": 50, "break_minutes": 10, "focus_sound": "rain", "focus_volume": 0.3})
    assert (r.json()["focus_minutes"], r.json()["focus_sound"]) == (50, "rain")
    assert client.patch("/api/settings", json={"focus_minutes": 0}).status_code == 422
    assert client.patch("/api/settings", json={"focus_volume": 2}).status_code == 422
    assert client.patch("/api/settings", json={"focus_sound": "thunder"}).status_code == 422


def test_reset_clears_focus(client):
    client.post("/api/focus/sessions", json={"kind": "countup", "seconds": 60, "local_date": "2026-11-27"})
    client.post("/api/reset")
    assert client.get("/api/focus/today", params={"on": "2026-11-27"}).json()["sessions"] == 0


def test_notify_is_safe(client, monkeypatch):
    import petal.routers.focus as focus

    calls = []
    monkeypatch.setattr(focus.native_notify, "ready", lambda: False)  # not the packaged app
    monkeypatch.setattr(focus.subprocess, "Popen", lambda args, **kw: calls.append(args))
    assert client.post("/api/notify", json={"title": 'Break "time"', "body": "Back in 5"}).status_code == 204
    if calls:  # macOS: quotes are escaped inside the AppleScript string
        assert calls[0][0] == "osascript" and '\\"time\\"' in calls[0][2]
    assert client.post("/api/notify", json={"title": ""}).status_code == 422


def test_reminders_claim_once_and_only_when_open(client):
    day = {"slot": "morning", "local_date": "2026-11-27"}
    # Nothing open yet: no reminder, but the slot is still used up for the day.
    assert client.post("/api/reminders/claim", json=day).json() == {"send": False, "todos": 0, "tasks": 0}
    client.post("/api/todos", json={"text": "tea"})
    assert client.post("/api/reminders/claim", json=day).json()["send"] is False  # already claimed today
    evening = {"slot": "evening", "local_date": "2026-11-27"}
    cols = client.get("/api/board").json()["columns"]
    client.post("/api/tasks", json={"title": "trip", "column_id": cols[0]["id"]})
    client.post("/api/tasks", json={"title": "shipped", "column_id": next(c["id"] for c in cols if c["is_done"])})
    assert client.post("/api/reminders/claim", json=evening).json() == {"send": True, "todos": 1, "tasks": 1}
    assert client.post("/api/reminders/claim", json=evening).json()["send"] is False  # once per day
    # Next day, but reminders switched off.
    client.patch("/api/settings", json={"reminders_enabled": False})
    assert client.post("/api/reminders/claim", json={"slot": "morning", "local_date": "2026-11-28"}).json()["send"] is False


def test_reminder_time_validation(client):
    assert client.patch("/api/settings", json={"reminder_morning": "07:30"}).json()["reminder_morning"] == "07:30"
    for bad in ["7:30", "24:00", "09:60", "nine"]:
        assert client.patch("/api/settings", json={"reminder_evening": bad}).status_code == 422


def test_notify_prefers_native_inside_the_app(client, monkeypatch):
    import petal.routers.focus as focus

    sent, popen = [], []
    monkeypatch.setattr(focus.native_notify, "ready", lambda: True)
    monkeypatch.setattr(focus.native_notify, "send", lambda title, body: sent.append((title, body)))
    monkeypatch.setattr(focus.subprocess, "Popen", lambda args, **kw: popen.append(args))
    assert client.post("/api/notify", json={"title": "Break's over", "body": "Ready?"}).status_code == 204
    assert sent == [("Break's over", "Ready?")] and popen == []


def test_dark_themes_and_dimming(client):
    for theme in ("navy", "black", "plum", "forest"):
        assert client.patch("/api/settings", json={"theme": theme}).json()["theme"] == theme
    assert client.patch("/api/settings", json={"theme": "teal"}).status_code == 422
    assert client.patch("/api/settings", json={"dim_with_time": False}).json()["dim_with_time"] is False
