import json
import uuid

import pytest
from fastapi.testclient import TestClient

import main
from main import app

client = TestClient(app)


@pytest.fixture(autouse=True)
def no_delay(monkeypatch):
    monkeypatch.setattr(main, "TOKEN_DELAY_S", 0)


def parse(body: str) -> list[tuple[str, dict]]:
    events = []
    for block in body.strip().split("\n\n"):
        lines = dict(line.split(": ", 1) for line in block.splitlines())
        events.append((lines["event"], json.loads(lines["data"])))
    return events


def test_health():
    r = client.get("/api/agent/health")
    assert r.status_code == 200
    assert r.json()["ok"] is True


def test_stream_contract_en():
    r = client.post("/api/agent", json={"message": "  hello   there ", "lang": "en"})
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/event-stream")
    events = parse(r.text)
    names = [e for e, _ in events]
    assert names[0] == "meta" and names[-1] == "done"
    assert set(names[1:-1]) == {"token"}
    uuid.UUID(events[0][1]["thread_id"])
    text = "".join(d["t"] for e, d in events if e == "token")
    assert "“hello there”" in text
    assert main.PUBLIC_EMAIL in text


def test_stream_ar_keeps_thread_id():
    tid = str(uuid.uuid4())
    r = client.post("/api/agent", json={"message": "أهلاً", "lang": "ar", "thread_id": tid})
    events = parse(r.text)
    assert events[0][1]["thread_id"] == tid
    text = "".join(d["t"] for e, d in events if e == "token")
    assert "أهلاً" in text and "اختبار اتصال" in text


@pytest.mark.parametrize(
    "body",
    [
        {"message": ""},
        {"message": "x" * 2001},
        {"message": "hi", "lang": "fr"},
        {"message": "hi", "thread_id": "not-a-uuid"},
        {},
    ],
)
def test_rejects_bad_input(body):
    assert client.post("/api/agent", json=body).status_code == 422
