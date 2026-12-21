"""Validation quality metrics for SupportTriage predictions."""
import json
from pathlib import Path


def score(rows):
    if not rows:
        raise ValueError("cannot score an empty validation set")
    truths = [r.get("truth") or {} for r in rows]
    labels = sorted({str(t.get("category", "")).strip().upper() for t in truths if t.get("category")})
    tp, fp, fn = dict.fromkeys(labels, 0), dict.fromkeys(labels, 0), dict.fromkeys(labels, 0)
    for row, truth in zip(rows, truths):
        expected = str(truth.get("category", "")).strip().upper()
        answer = row.get("answer")
        predicted = str(answer.get("category", "")).strip().upper() if isinstance(answer, dict) else None
        if predicted == expected and expected in tp:
            tp[expected] += 1
        else:
            if predicted in fp: fp[predicted] += 1
            if expected in fn: fn[expected] += 1
    f1 = [2 * tp[c] / (2 * tp[c] + fp[c] + fn[c]) if 2 * tp[c] + fp[c] + fn[c] else 0.0 for c in labels]
    n = len(rows)
    return {"macro_f1_category": round(sum(f1) / len(f1), 3) if f1 else 0.0,
            "acc_intent": round(100 * sum(isinstance(r.get("answer"), dict) and str(r["answer"].get("intent", "")).strip().lower() == str((r.get("truth") or {}).get("intent", "")).strip().lower() for r in rows) / n, 1),
            "json_valid_pct": round(100 * sum(isinstance(r.get("answer"), dict) for r in rows) / n, 1)}


def load_jsonl(path):
    return [json.loads(x) for x in Path(path).read_text(encoding="utf-8").splitlines() if x.strip()]

if __name__ == "__main__":
    import argparse
    p = argparse.ArgumentParser(); p.add_argument("predictions", type=Path); a = p.parse_args()
    print(json.dumps(score(load_jsonl(a.predictions)), indent=2))
