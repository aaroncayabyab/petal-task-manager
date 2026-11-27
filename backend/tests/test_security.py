"""Other websites must not be able to change (or, via DNS rebinding, read) Petal's data."""

import pytest
from fastapi.testclient import TestClient

EVIL = "https://evil.example"


def test_cross_site_reset_is_refused(client):
    client.post("/api/todos", json={"text": "tea"})
    r = client.post("/api/reset", headers={"Origin": EVIL})
    assert r.status_code == 403
    assert len(client.get("/api/todos").json()) == 1  # nothing was deleted


@pytest.mark.parametrize("origin", [EVIL, "null", "http://127.0.0.1:9999", "http://testserver.evil.example"])
def test_cross_site_writes_are_refused(client, origin):
    assert client.post("/api/todos", json={"text": "x"}, headers={"Origin": origin}).status_code == 403
    assert client.get("/api/todos").json() == []


def test_cross_site_fetch_metadata_without_origin_is_refused(client):
    assert client.post("/api/reset", headers={"Sec-Fetch-Site": "cross-site"}).status_code == 403


def test_same_origin_and_local_tools_are_allowed(client):
    assert client.post("/api/todos", json={"text": "a"}, headers={"Origin": "http://testserver"}).status_code == 201
    assert client.post("/api/todos", json={"text": "b"}, headers={"Sec-Fetch-Site": "same-origin"}).status_code == 201
    assert client.post("/api/todos", json={"text": "c"}).status_code == 201  # curl, no Origin


def test_reads_from_other_sites_still_work_without_cors(client):
    # Safe methods pass; the browser itself withholds the response (no CORS headers).
    r = client.get("/api/settings", headers={"Origin": EVIL})
    assert r.status_code == 200 and "access-control-allow-origin" not in r.headers


@pytest.mark.parametrize("host", ["127.0.0.1:47326", "localhost:8000", "[::1]:8000", "LOCALHOST"])
def test_local_hosts_are_accepted(client, host):
    assert client.get("/api/health", headers={"Host": host}).status_code == 200


@pytest.mark.parametrize("host", ["evil.example", "evil.example:47326", "127.0.0.1.evil.example", ""])
def test_other_hosts_are_refused(client, host):
    """DNS rebinding: a foreign domain pointed at 127.0.0.1 still sends its own Host."""
    assert client.get("/api/settings", headers={"Host": host}).status_code == 400


def test_dev_frontend_origin_is_allowed(tmp_path, monkeypatch):
    from petal.db import get_engine
    from petal.main import create_app

    monkeypatch.setenv("PETAL_DATA_DIR", str(tmp_path))
    monkeypatch.setenv("PETAL_CORS_ORIGINS", "http://localhost:3000")
    get_engine.cache_clear()
    with TestClient(create_app()) as c:
        assert c.post("/api/todos", json={"text": "dev"}, headers={"Origin": "http://localhost:3000"}).status_code == 201
        assert c.post("/api/todos", json={"text": "no"}, headers={"Origin": EVIL}).status_code == 403
    get_engine().dispose()
    get_engine.cache_clear()
