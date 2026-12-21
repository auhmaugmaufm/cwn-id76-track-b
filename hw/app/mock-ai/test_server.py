import json

from fastapi.testclient import TestClient

from server import app

client = TestClient(app)


def events(response):
    return [json.loads(line[6:]) for line in response.text.splitlines() if line.startswith("data: {")]


def test_default_stream(monkeypatch):
    monkeypatch.setenv("MOCK_DELAY_MS", "0")
    response = client.post("/v1/chat/completions", json={"messages": [{"role": "user", "content": "hello"}], "stream": True, "stream_options": {"include_usage": True}})
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/event-stream")
    frames = events(response)
    text = "".join(c["delta"].get("content", "") for frame in frames for c in frame.get("choices", []))
    assert json.loads(text) == {"category": "ORDER", "intent": "cancel_order", "reply": "x" * 120}
    token = next(c["logprobs"]["content"][0] for frame in frames for c in frame.get("choices", []) if c.get("logprobs", {}).get("content"))
    assert token["token"] == "ORDER"
    assert token["logprob"] == __import__("math").log(0.905)
    assert any("usage" in frame for frame in frames)
    assert response.text.rstrip().endswith("data: [DONE]")


def test_prefix_and_unknown_category(monkeypatch):
    monkeypatch.setenv("MOCK_DELAY_MS", "0")
    response = client.post("/v1/chat/completions", json={"messages": [{"role": "user", "content": "[[OTHER:72:21]] sample"}], "stream": True})
    text = "".join(c["delta"].get("content", "") for frame in events(response) for c in frame.get("choices", []))
    assert json.loads(text) == {"category": "OTHER", "intent": "unknown", "reply": "x" * 21}


def test_poison_and_fail2(monkeypatch):
    monkeypatch.setenv("MOCK_DELAY_MS", "0")
    for attempt in (1, 2, 3):
        response = client.post("/v1/chat/completions", json={"messages": [{"role": "user", "content": "poison"}]}, headers={"X-Attempt": str(attempt)})
        assert response.status_code == 500
    for attempt in (1, 2):
        response = client.post("/v1/chat/completions", json={"messages": [{"role": "user", "content": "fail2"}]}, headers={"X-Attempt": str(attempt)})
        assert response.status_code == 500
    response = client.post("/v1/chat/completions", json={"messages": [{"role": "user", "content": "fail2"}]}, headers={"X-Attempt": "3"})
    assert response.status_code == 200
