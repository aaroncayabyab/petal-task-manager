import pytest
from fastapi.testclient import TestClient


@pytest.fixture(autouse=True)
def _test_host(monkeypatch):
    # TestClient sends `Host: testserver`; the app only accepts local host names otherwise.
    monkeypatch.setenv("PETAL_ALLOWED_HOSTS", "testserver")


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("PETAL_DATA_DIR", str(tmp_path))
    from petal.db import get_engine
    from petal.main import create_app

    get_engine.cache_clear()
    with TestClient(create_app()) as c:
        yield c
    get_engine().dispose()
    get_engine.cache_clear()


@pytest.fixture
def board(client):
    return client.get("/api/board").json()


def col_id(board, name):
    return next(c["id"] for c in board["columns"] if c["name"] == name)
