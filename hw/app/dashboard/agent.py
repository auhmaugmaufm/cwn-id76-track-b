"""Read-only telemetry API for a dashboard connected through an SSH tunnel."""
import csv
import json
import os
import subprocess
import time
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

HW_ROOT = Path(os.environ.get("HW_ROOT", "/root/hw"))
app = FastAPI(title="Training dashboard telemetry")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:9001", "http://localhost:9001"],
    allow_methods=["GET"],
    allow_headers=["*"],
)


@app.get("/gpu")
def gpu():
    try:
        output = subprocess.check_output(
            ["nvidia-smi", "--query-gpu=index,uuid,name,utilization.gpu,memory.used,memory.total",
             "--format=csv,noheader,nounits"], text=True, timeout=3,
        )
        cards = []
        for row in csv.reader(output.splitlines(), skipinitialspace=True):
            if len(row) >= 6:
                cards.append({"index": row[0], "uuid": row[1], "name": row[2],
                              "utilization_gpu": row[3], "memory_used": row[4], "memory_total": row[5]})
        return {"cards": cards, "utc": time.time()}
    except (OSError, subprocess.SubprocessError):
        return {"cards": [], "error": "nvidia-smi unavailable", "utc": time.time()}


def read_csv(path: Path):
    try:
        with path.open(newline="", encoding="utf-8") as stream:
            return list(csv.DictReader(stream))
    except (OSError, csv.Error, UnicodeError):
        return []


@app.get("/train")
def train():
    root = HW_ROOT / "results" / "train"
    return {"train": read_csv(root / "train-log.csv"), "val": read_csv(root / "val-log.csv")}


@app.get("/eval")
def evaluation():
    expected = {"baseline_predictions.jsonl": 200, "predictions.jsonl": 200,
                "val_predictions.jsonl": 800}
    files = {}
    for name, count in expected.items():
        path = HW_ROOT / "results" / "quality" / name
        lines = errors = 0
        try:
            with path.open(encoding="utf-8") as stream:
                for line in stream:
                    if not line.strip():
                        continue
                    lines += 1
                    try:
                        item = json.loads(line)
                        if isinstance(item, dict) and item.get("error"):
                            errors += 1
                    except json.JSONDecodeError:
                        errors += 1
        except OSError:
            pass
        files[name] = {"count": lines, "expected": count, "errors": errors}
    return {"files": files}


@app.get("/meta")
def meta():
    phase_path = HW_ROOT / "PHASE"
    try:
        phase = phase_path.read_text(encoding="utf-8").strip().splitlines()[0]
    except (OSError, IndexError):
        phase = ""
    try:
        sha = subprocess.check_output(["git", "-C", str(Path.home() / "evidence"), "rev-parse", "--short", "HEAD"],
                                      text=True, stderr=subprocess.DEVNULL, timeout=2).strip()
    except (OSError, subprocess.SubprocessError):
        sha = ""
    return {"tag": "hw-76b-g4jy8g", "nonce": "g4jy8geud7qr", "utc": time.time(), "phase": phase, "sha": sha}
