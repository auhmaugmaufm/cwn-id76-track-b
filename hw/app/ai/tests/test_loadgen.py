import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parents[1] / "loadgen"))
from loadgen import NONCE, SEED, ordered
from summarize import percentile, summarize


def test_percentile_nearest_rank_20_values():
    values = list(range(1, 21))
    assert percentile(values, .95) == 19
    assert percentile(values, .05) == 1


def test_seed_order():
    assert SEED == 1313586036
    items = [("z", ""), ("a", ""), ("m", "")]
    got = ordered(items)
    expected = sorted(items, key=lambda item: __import__("hashlib").sha256(f"{NONCE}:{item[0]}".encode()).hexdigest())
    assert got == expected
    assert [got[(user + request) % len(got)][0] for user, request in ((0, 0), (1, 0), (0, 1), (2, 2))] == [got[0][0], got[1][0], got[1][0], got[1][0]]


def test_summarize_synthetic(tmp_path):
    source = tmp_path / "loadgen_raw.jsonl"
    rows = []
    for i in range(20):
        rows.append({"config": "c3", "n": 2, "run": 1, "level_start": 100,
                     "t_start": 110 + i, "t_first": 110.1 + i, "t_end": 111 + i,
                     "ttft_ms": 100, "speed_tps": 20 + i, "completion_tokens": 21,
                     "status": 200, "error": None, "stream_broken": False})
    source.write_text("".join(json.dumps(row) + "\n" for row in rows), encoding="utf-8")
    output = summarize(source, tmp_path / "summary.json")
    level = output["levels"][0]
    assert level["p95_ttft_ms"] == 100
    assert level["p5_speed_tps"] == 20
    assert level["throughput_rps"] == 20 / 60
    assert level["tokens_per_s"] == 7
    assert output["capacity"]["c3"] == 2
