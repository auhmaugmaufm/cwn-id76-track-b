import importlib.util
import json
from pathlib import Path

from fastapi.testclient import TestClient

MODULE = Path(__file__).parents[1] / "agent.py"
spec = importlib.util.spec_from_file_location("dashboard_agent", MODULE)
agent = importlib.util.module_from_spec(spec)
spec.loader.exec_module(agent)


def test_dashboard_endpoints_and_cors(tmp_path, monkeypatch):
    monkeypatch.setattr(agent, "HW_ROOT", tmp_path)
    train = tmp_path / "results" / "train"
    quality = tmp_path / "results" / "quality"
    train.mkdir(parents=True)
    quality.mkdir(parents=True)
    (train / "train-log.csv").write_text("step,train_loss\n1,0.5\n")
    (train / "val-log.csv").write_text("epoch,val_metric\n1,0.8\n")
    (tmp_path / "PHASE").write_text("train\n")
    for name in ("baseline_predictions.jsonl", "predictions.jsonl", "val_predictions.jsonl"):
        (quality / name).write_text(json.dumps({"ok": True}) + "\n" + "{bad json}\n")

    client = TestClient(agent.app)
    assert client.get("/train").json() == {
        "train": [{"step": "1", "train_loss": "0.5"}],
        "val": [{"epoch": "1", "val_metric": "0.8"}],
    }
    ev = client.get("/eval").json()["files"]
    assert ev["baseline_predictions.jsonl"] == {"count": 2, "expected": 200, "errors": 1}
    assert ev["val_predictions.jsonl"]["expected"] == 800
    meta = client.get("/meta").json()
    assert (meta["tag"], meta["nonce"], meta["phase"]) == ("hw-76b-g4jy8g", "g4jy8geud7qr", "train")
    assert isinstance(meta["utc"], float) and "sha" in meta
    gpu = client.get("/gpu").json()
    assert isinstance(gpu["cards"], list)
    response = client.get("/meta", headers={"Origin": "http://127.0.0.1:9001"})
    assert response.headers["access-control-allow-origin"] == "http://127.0.0.1:9001"
    assert client.get("/meta", headers={"Origin": "http://localhost:9001"}).headers["access-control-allow-origin"] == "http://localhost:9001"
