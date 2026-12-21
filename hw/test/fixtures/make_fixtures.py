#!/usr/bin/env python3
"""Create deterministic text payloads for SupportTriage browser exploration."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent / "real"
ROOT.mkdir(parents=True, exist_ok=True)
fixtures = {
    "plain-order.txt": "where is it\n",
    "refund-warn.txt": "[[REFUND:74:120]] refund please\n",
    "refund-alert.txt": "[[REFUND:75:120]] refund please\n",
    "poison.txt": "order poison check\n",
    "fail2.txt": "order fail2 check\n",
    "thai-500.txt": "ก" * 500 + "\n",
}
for name, content in fixtures.items():
    (ROOT / name).write_text(content, encoding="utf-8")
print(f"created {len(fixtures)} text fixtures in {ROOT}")
