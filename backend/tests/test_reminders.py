import plistlib
from datetime import date, datetime

from sqlmodel import Session

from petal import reminders
from petal.db import get_engine
from petal.models import Settings


def at(h, m):
    return datetime(2026, 11, 27, h, m)


def test_due_slot_picks_latest_passed_reminder():
    s = Settings()  # 09:00 / 18:00
    assert reminders.due_slot(s, at(8, 59)) is None
    assert reminders.due_slot(s, at(9, 0)) == "morning"
    assert reminders.due_slot(s, at(13, 30)) == "morning"  # woke late: still the morning one
    assert reminders.due_slot(s, at(18, 0)) == "evening"
    assert reminders.due_slot(s, at(23, 59)) == "evening"
    s.reminder_morning, s.reminder_evening = "07:15", "21:45"
    assert reminders.due_slot(s, at(21, 44)) == "morning"


def test_text_in_each_language():
    assert reminders.text("en", "morning", 3, 1) == ("Good morning", "You have 3 to-dos and 1 board task open.")
    assert reminders.text("en", "evening", 0, 2) == ("Evening check-in", "You have 2 board tasks open.")
    assert reminders.text("ko", "morning", 2, 0) == ("좋은 아침이에요", "할 일 2개가 남아 있어요.")
    assert reminders.text("es", "evening", 1, 1)[1] == "Tienes 1 pendiente y 1 tarea del tablero por hacer."
    assert reminders.text("xx", "morning", 1, 0)[0] == "Good morning"  # unknown language → English
    for lang in ("en", "es", "ko", "tl", "it", "pt", "zh"):
        title, body = reminders.text(lang, "evening", 2, 3)
        assert title and "2" in body and "3" in body


def test_agent_plist_and_sync(tmp_path, monkeypatch):
    calls = []
    monkeypatch.setattr(reminders, "_launchctl", lambda *a: calls.append(a[0]))
    path = tmp_path / "LaunchAgents" / "app.petal.reminders.plist"
    s = Settings(reminder_morning="07:30", reminder_evening="21:05")

    reminders.sync_agent(s, path=path, executable="/Applications/Petal.app/Contents/MacOS/Petal")
    plist = plistlib.loads(path.read_bytes())
    assert plist["Label"] == "app.petal.reminders"
    assert plist["ProgramArguments"] == ["/Applications/Petal.app/Contents/MacOS/Petal", "--remind"]
    assert plist["StartCalendarInterval"] == [{"Hour": 7, "Minute": 30}, {"Hour": 21, "Minute": 5}]
    assert calls == ["bootout", "bootstrap"]

    reminders.sync_agent(s, path=path, executable="/Applications/Petal.app/Contents/MacOS/Petal")
    assert calls == ["bootout", "bootstrap"]  # unchanged → not reloaded

    s.reminders_enabled = False
    reminders.sync_agent(s, path=path, executable="x")
    assert not path.exists() and calls[-1] == "bootout"


def test_helper_claims_once_and_respects_settings(client):
    client.post("/api/todos", json={"text": "tea"})
    # Outside the packaged app native notifications aren't available, so the helper reports
    # failure after claiming; the important part is the shared once-a-day mark.
    assert reminders.run_helper("morning") == 1
    with Session(get_engine()) as s:
        assert s.get(Settings, 1).reminder_morning_sent == date.today()
    assert reminders.run_helper("morning") == 0  # already sent today: nothing to do
    r = client.post("/api/reminders/claim", json={"slot": "morning", "local_date": str(date.today())}).json()
    assert r["send"] is False  # the app won't double up either
    client.patch("/api/settings", json={"reminders_enabled": False})
    assert reminders.run_helper("evening") == 0


def test_agent_not_managed_outside_the_app():
    assert reminders.manages_agent() is False  # tests aren't the frozen macOS app
