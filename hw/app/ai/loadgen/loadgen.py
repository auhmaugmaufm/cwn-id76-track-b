"""Closed-loop streaming load generator for SupportTriage's vLLM endpoint."""
import argparse
import concurrent.futures
import csv
import hashlib
import json
import math
import os
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path

TAG = "hw-76b-g4jy8g"
NONCE = "g4jy8geud7qr"
SEED = int(hashlib.sha256(NONCE.encode()).hexdigest()[:8], 16)
LEVELS = (1, 2, 4, 8, 16, 32, 64, 128, 256, 512)


def ordered(items):
    return sorted(items, key=lambda x: hashlib.sha256(f"{NONCE}:{x[0]}".encode()).hexdigest())


def load_items(folder):
    folder = Path(folder)
    items = []
    if folder.is_file() and folder.suffix.lower() == ".csv":
        with folder.open(newline="", encoding="utf-8") as stream:
            for index, row in enumerate(csv.DictReader(stream)):
                if row.get("split") and row["split"].lower() not in ("val", "validation"):
                    continue
                item_id = row.get("id") or str(index)
                value = row.get("instruction") or row.get("text") or row.get("prompt")
                if value:
                    items.append((item_id, value.strip()))
    elif folder.is_dir():
        manifest = folder / "manifest.csv"
        if manifest.exists():
            with manifest.open(newline="", encoding="utf-8") as stream:
                for row in csv.DictReader(stream):
                    item_id = row.get("id") or row.get("item_id")
                    value = row.get("text") or row.get("instruction") or row.get("prompt")
                    if not value and item_id:
                        candidates = [folder / item_id]
                        if not Path(item_id).suffix:
                            candidates.extend(folder / (item_id + suffix) for suffix in (".txt", ".json", ".jsonl"))
                        for path in candidates:
                            if path.is_file():
                                value = path.read_text(encoding="utf-8").strip()
                                break
                    if item_id and value:
                        items.append((item_id, value))
        else:
            for path in sorted(folder.iterdir()):
                if path.name.startswith("._") or path.name == "manifest.csv" or not path.is_file():
                    continue
                try:
                    value = path.read_text(encoding="utf-8").strip()
                except (UnicodeError, OSError):
                    continue
                if value:
                    items.append((path.stem, value))
    if not items:
        raise ValueError(f"no text items found in {folder}")
    return ordered(items)


def request_body(prompt, text):
    return json.dumps({"model": "trained", "messages": [
        {"role": "system", "content": prompt}, {"role": "user", "content": text}],
        "stream": True, "stream_options": {"include_usage": True}, "temperature": 0,
        "max_tokens": 256, "logprobs": True, "top_logprobs": 1}, ensure_ascii=False).encode()


def stream_once(item_id, text, prompt, url, key, timeout=60):
    started = time.time()
    first = None
    status, rid, upstream, error = 0, None, None, None
    completion_tokens = None
    done = False
    req = urllib.request.Request(url, data=request_body(prompt, text), headers={
        "Authorization": "Bearer " + key, "Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as response:
            status = response.status
            rid, upstream = response.headers.get("X-Request-Id"), response.headers.get("X-Upstream")
            if status != 200:
                error = f"http_{status}"
            else:
                for raw_line in response:
                    line = raw_line.decode("utf-8", errors="replace").strip()
                    if not line.startswith("data:"):
                        continue
                    payload = line[5:].strip()
                    if payload == "[DONE]":
                        done = True
                        break
                    try:
                        chunk = json.loads(payload)
                    except json.JSONDecodeError:
                        continue
                    usage = chunk.get("usage") or {}
                    if "completion_tokens" in usage:
                        completion_tokens = usage["completion_tokens"]
                    choices = chunk.get("choices") or []
                    if choices:
                        content = (choices[0].get("delta") or {}).get("content")
                        if content and first is None:
                            first = time.time()
    except urllib.error.HTTPError as exc:
        status = exc.code
        rid, upstream = exc.headers.get("X-Request-Id"), exc.headers.get("X-Upstream")
        error = f"http_{exc.code}"
    except TimeoutError:
        error = "timeout"
    except Exception as exc:
        error = "timeout" if isinstance(exc, (TimeoutError,)) else "connect"
    ended = time.time()
    broken = status == 200 and not done
    if broken and not error:
        error = "stream_broken"
    if status == 200 and done and (completion_tokens is None or completion_tokens < 2):
        error = "completion_tokens_lt_2"
    ttft_ms = (first - started) * 1000 if first is not None else None
    speed_tps = ((completion_tokens - 1) / max(ended - first, .001)) if first is not None and completion_tokens is not None and completion_tokens >= 1 else None
    return {"tag": TAG, "request_id": rid, "x_upstream": upstream, "status": status,
            "error": error, "config": None, "n": None, "run": 1, "user": None,
            "item_id": item_id, "level_start": None, "t_start": started, "t_first": first,
            "t_end": ended, "completion_tokens": completion_tokens, "stream_broken": broken,
            "ttft_ms": ttft_ms, "speed_tps": speed_tps}


def worker(user, n, deadline, items, prompt, url, key, config, level_start, rows, lock):
    j = 0
    while time.monotonic() < deadline:
        item_id, text = items[(user + j) % len(items)]
        j += 1
        row = stream_once(item_id, text, prompt, url, key)
        row.update(config=config, n=n, user=user, level_start=level_start)
        with lock:
            rows.append(row)


def percentile(values, q):
    values = sorted(values)
    return values[max(0, math.ceil(q * len(values)) - 1)] if values else None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--config", choices=("c1", "c2", "c3"), required=True)
    parser.add_argument("--images", "--items", dest="items", type=Path, required=True)
    parser.add_argument("--prompt", type=Path, default=Path("/root/hw/results/train/prompt.md"))
    parser.add_argument("--key", default=os.getenv("AI_API_KEY", ""))
    parser.add_argument("--url", default="http://127.0.0.1:8080/v1/chat/completions")
    parser.add_argument("--output", default="/root/hw/results/serving/loadgen_raw.jsonl")
    parser.add_argument("--warmup", type=int, default=10)
    parser.add_argument("--duration", type=int, default=60)
    args = parser.parse_args()
    if not args.key:
        parser.error("--key or AI_API_KEY is required")
    items = load_items(args.items)
    prompt = args.prompt.read_text(encoding="utf-8")
    rows, lock, failed = [], threading.Lock(), 0
    for n in LEVELS:
        start = time.time()
        deadline = time.monotonic() + args.warmup + args.duration
        with concurrent.futures.ThreadPoolExecutor(max_workers=n) as pool:
            jobs = [pool.submit(worker, user, n, deadline, items, prompt, args.url, args.key,
                                args.config, start, rows, lock) for user in range(n)]
            concurrent.futures.wait(jobs)
        measured = [r for r in rows if r["n"] == n and r["level_start"] == start and start + args.warmup <= r["t_start"] < start + args.warmup + args.duration]
        good = [r for r in measured if r["status"] == 200 and not r["error"]]
        p95, p5 = percentile([r["ttft_ms"] for r in good if r["ttft_ms"] is not None], .95), percentile([r["speed_tps"] for r in good if r["speed_tps"] is not None], .05)
        passed = p95 is not None and p5 is not None and p95 <= 2000 and p5 >= 15 and len(measured) and (len(measured)-len(good))/len(measured) < .01
        failed = 0 if passed else failed + 1
        if failed >= 2:
            break
    dest = Path(args.output)
    dest.parent.mkdir(parents=True, exist_ok=True)
    with dest.open("w", encoding="utf-8") as stream:
        for row in rows:
            stream.write(json.dumps(row, separators=(",", ":")) + "\n")

if __name__ == "__main__":
    main()
