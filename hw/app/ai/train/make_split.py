"""Reproducibly split bitext rows, excluding the held-out i % 10 == 9 bucket."""
import argparse
import csv
import hashlib
import json
import random
from collections import Counter
from pathlib import Path

SEED = 1313586036
NONCE = "g4jy8geud7qr"


def row_instruction(row):
    return (row.get("instruction") or row.get("text") or "").strip()


def make_split(rows, train_n=8000, val_n=800, seed=SEED):
    train_pool = [i for i in range(len(rows)) if i % 10 in range(8)]
    val_pool = [i for i in range(len(rows)) if i % 10 == 8]
    if len(train_pool) < train_n or len(val_pool) < val_n:
        raise ValueError(f"need {train_n} train-pool and {val_n} validation-pool rows; got {len(train_pool)} and {len(val_pool)}")
    # Each pool gets a fresh Random instance, as prescribed by the assignment.
    train = sorted(random.Random(seed).sample(train_pool, train_n))
    val = sorted(random.Random(seed).sample(val_pool, val_n))
    return {"train": train, "val": val}


def write_artifacts(rows, split, output):
    output.mkdir(parents=True, exist_ok=True)
    manifest = {"train": [{"id": i, "sha256": hashlib.sha256(row_instruction(rows[i]).encode()).hexdigest()} for i in split["train"]],
                "val": [{"id": i, "sha256": hashlib.sha256(row_instruction(rows[i]).encode()).hexdigest()} for i in split["val"]]}
    (output / "split.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    categories = Counter((r.get("category") or "").strip() for r in rows)
    license_name = next((r.get("license") for r in rows if r.get("license")), "Not specified in source dataset")
    (output / "DATA-CARD.md").write_text("# Data card\n\n" + f"Source rows: {len(rows)}\n\nLicense: {license_name}\n\n## Category counts\n\n" + "\n".join(f"- {k or '(missing)'}: {v}" for k, v in sorted(categories.items())) + "\n", encoding="utf-8")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("bitext", type=Path, help="CSV with instruction/text and response columns")
    p.add_argument("--output", type=Path, default=Path("results/train"))
    args = p.parse_args()
    with args.bitext.open(newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    split = make_split(rows)
    write_artifacts(rows, split, args.output)
    print(f"train={len(split['train'])} val={len(split['val'])}; excluded mod9")

if __name__ == "__main__": main()
