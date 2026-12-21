"""Summarize SupportTriage loadgen records using nearest-rank percentiles."""
import json
import math
from pathlib import Path


def percentile(values, q):
    xs = sorted(values)
    return xs[max(0, math.ceil(q * len(xs)) - 1)] if xs else None


def summarize(path, output=None):
    rows = [json.loads(line) for line in Path(path).read_text(encoding="utf-8").splitlines() if line.strip()]
    levels = sorted({(r["config"], r["n"], r["run"], r["level_start"]) for r in rows})
    result = {"levels": [], "capacity": {}}
    for config, n, run, start in levels:
        rs = [r for r in rows if (r["config"], r["n"], r["run"], r["level_start"]) == (config, n, run, start)
              and start + 10 <= r["t_start"] < start + 70]
        good = [r for r in rs if r.get("status") == 200 and not r.get("error")]
        ttft = [r["ttft_ms"] for r in good if isinstance(r.get("ttft_ms"), (int, float))]
        speeds = [r["speed_tps"] for r in good if isinstance(r.get("speed_tps"), (int, float))]
        errors = len(rs) - len(good)
        err_rate = errors / len(rs) if rs else 1
        p95, p5 = percentile(ttft, .95), percentile(speeds, .05)
        passed = p95 is not None and p5 is not None and p95 <= 2000 and p5 >= 15 and err_rate < .01
        result["levels"].append({"config": config, "n": n, "run": run, "requests": len(rs),
            "errors": errors, "p95_ttft_ms": p95, "p5_speed_tps": p5,
            "throughput_rps": len(good) / 60, "tokens_per_s": sum(r.get("completion_tokens", 0) or 0 for r in good) / 60,
            "error_rate": err_rate, "pass": passed})
    for config in sorted({row["config"] for row in result["levels"]}):
        result["capacity"][config] = max((r["n"] for r in result["levels"] if r["config"] == config and r["pass"]), default=0)
    destination = Path(output) if output else Path(path).with_name("summary.json")
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    return result


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("input")
    parser.add_argument("--output")
    args = parser.parse_args()
    print(json.dumps(summarize(args.input, args.output), indent=2))
