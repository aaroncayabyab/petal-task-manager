import os
import sqlite3

from petal import versioning


def _db(path, rows):
    with sqlite3.connect(path) as db:
        db.execute("PRAGMA journal_mode=WAL")  # like the real database
        db.execute("CREATE TABLE IF NOT EXISTS t (x)")
        db.executemany("INSERT INTO t VALUES (?)", [(r,) for r in rows])


def test_first_install_has_nothing_to_back_up(tmp_path):
    assert versioning.backup_on_upgrade(tmp_path, "0.1.0") is None
    assert (tmp_path / "version").read_text() == "0.1.0"


def test_backs_up_once_per_new_version(tmp_path):
    _db(tmp_path / "petal.db", ["tea", "trip"])
    (tmp_path / "version").write_text("0.1.0")
    assert versioning.backup_on_upgrade(tmp_path, "0.1.0") is None  # same version: nothing

    backup = versioning.backup_on_upgrade(tmp_path, "0.2.0")
    assert backup is not None and backup.name.startswith("petal-0.1.0-")
    with sqlite3.connect(backup) as db:
        assert [r[0] for r in db.execute("SELECT x FROM t")] == ["tea", "trip"]
    assert (tmp_path / "version").read_text() == "0.2.0"
    with sqlite3.connect(backup) as db:
        assert db.execute("PRAGMA journal_mode").fetchone()[0] == "delete"
    assert sorted(p.name for p in backup.parent.iterdir()) == [backup.name]  # no -wal/-shm
    assert versioning.backup_on_upgrade(tmp_path, "0.2.0") is None  # only on the first run


def test_keeps_only_the_latest_backups(tmp_path):
    _db(tmp_path / "petal.db", ["x"])
    folder = tmp_path / "backups"
    folder.mkdir()
    for i in range(7):
        f = folder / f"petal-0.{9 - i}.0-old.db"  # names deliberately out of time order
        f.write_bytes(b"")
        os.utime(f, (1_000_000 + i, 1_000_000 + i))
    newest = versioning.backup_on_upgrade(tmp_path, "9.9.9")
    left = sorted(p.name for p in folder.glob("petal-*.db"))
    assert len(left) == versioning.KEEP_BACKUPS and newest.name in left
    assert "petal-0.9.0-old.db" not in left and "petal-0.8.0-old.db" not in left  # the two oldest went


def test_health_reports_version(client):
    assert client.get("/api/health").json()["version"] == versioning.current_version()
