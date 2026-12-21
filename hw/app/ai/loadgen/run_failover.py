"""Run a 90 second streaming load and kill the GPU 1 vLLM listener at second 30."""
import argparse
import concurrent.futures
import json
import os
import subprocess
import threading
import time
from datetime import datetime, timezone
from pathlib import Path


def utc():
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def kill_gpu1_processes():
    """fuser only kills the API listener; vLLM EngineCore children keep GPU 1 memory. Kill every compute PID on GPU index 1."""
    try:
        gpus = subprocess.run(["nvidia-smi", "--query-gpu=index,uuid", "--format=csv,noheader"], capture_output=True, text=True, check=False).stdout.splitlines()
        uuid1 = next(line.split(",")[1].strip() for line in gpus if line.split(",")[0].strip() == "1")
        apps = subprocess.run(["nvidia-smi", "--query-compute-apps=pid,gpu_uuid", "--format=csv,noheader"], capture_output=True, text=True, check=False).stdout.splitlines()
        for line in apps:
            pid, uuid = [x.strip() for x in line.split(",")]
            if uuid == uuid1:
                subprocess.run(["kill", "-9", pid], check=False)
    except (StopIteration, ValueError, OSError):
        pass


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--n-users", type=int, required=True)
    parser.add_argument("--images", "--items", dest="items", default="/root/hw/hidden_eval")
    parser.add_argument("--prompt", default="/root/hw/results/train/prompt.md")
    parser.add_argument("--key", default=os.getenv("AI_API_KEY", ""))
    parser.add_argument("--url", default="http://127.0.0.1:8080/v1/chat/completions")
    parser.add_argument("--output", default="/root/hw/results/serving/failover_timeline.json")
    parser.add_argument("--raw-output", default="/root/hw/results/serving/failover_raw.jsonl")
    args = parser.parse_args()
    from loadgen import TAG, load_items, worker
    items = load_items(args.items)
    prompt = Path(args.prompt).read_text(encoding="utf-8")
    rows, lock = [], threading.Lock()
    t0 = time.monotonic()
    wall_start = time.time()
    entry = {"tag": TAG, "t0_utc": utc(), "stop_utc": None, "restart_utc": None,
             "stopped_upstreams": ["127.0.0.1:8002"], "n_users": args.n_users}
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.n_users) as pool:
        jobs = [pool.submit(worker, u, args.n_users, t0 + 90, items, prompt, args.url, args.key,
                            "c3", wall_start, rows, lock) for u in range(args.n_users)]
        time.sleep(max(0, 30 - (time.monotonic() - t0)))
        subprocess.run(["fuser", "-k", "8002/tcp"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False)
        kill_gpu1_processes()
        entry["stop_utc"] = utc()
        time.sleep(max(0, 90 - (time.monotonic() - t0)))
        entry["restart_utc"] = utc()
        concurrent.futures.wait(jobs)
    raw = Path(args.raw_output)
    raw.parent.mkdir(parents=True, exist_ok=True)
    raw.write_text("".join(json.dumps(row, separators=(",", ":")) + "\n" for row in rows), encoding="utf-8")
    Path(args.output).write_text(json.dumps(entry, indent=2) + "\n", encoding="utf-8")

if __name__ == "__main__":
    main()
