#!/usr/bin/env python3
"""ตรวจแผนระยะ B (B1–B2) · ใช้: python3 hw/tools/check_plan.py (รันที่ root ของ repo)"""
import json, sys
from pathlib import Path
PLAN = Path(__file__).resolve().parents[1] / "plan"
res = []
def check(name, ok, detail=""): res.append((name, bool(ok), detail))
try:
    blocks = json.loads((PLAN / "blocks.json").read_text(encoding="utf-8"))
except Exception as e:
    print("FAIL  อ่าน blocks.json ไม่ได้:", e); sys.exit(1)
ids = [b.get("id") for b in blocks]
check("B1 จำนวนบล็อก 10–14", 10 <= len(blocks) <= 14, f"{len(blocks)} บล็อก")
fields = ["id", "title", "size", "depends_on", "skill", "output", "done"]
bad = [b.get("id", "?") for b in blocks if any(f not in b for f in fields)]
check("B1 ทุกบล็อกมี field ครบ 7 ตัว", not bad, f"ขาด: {bad}")
check("B1 size เป็น S/M/L", all(b.get("size") in ("S", "M", "L") for b in blocks))
check("B1 depends_on เป็น list และอ้าง id ที่มีจริง", all(isinstance(b.get("depends_on"), list) and all(d in ids for d in b["depends_on"]) for b in blocks))
check("B1 id ไม่ซ้ำ", len(ids) == len(set(ids)))
skills = {b.get("skill") for b in blocks}
check("B1 สกิล ≥ 4 ชนิด", len(skills) >= 4, f"{sorted(skills)}")
check("B1 มีบล็อก review ≥ 1", any(b.get("kind") == "review" or "review" in str(b.get("title", "")).lower() for b in blocks))
# topological sort
deps = {b["id"]: set(b["depends_on"]) for b in blocks}; order = []
while deps:
    ready = [k for k, v in deps.items() if not v]
    if not ready: break
    for k in ready: order.append(k); deps.pop(k)
    for v in deps.values(): v.difference_update(ready)
check("B1 depends_on ไม่วนเป็นวง", not deps, f"วงที่: {sorted(deps)}" if deps else "")
check("B2 มี dag.png + gantt-plan.png", (PLAN / "dag.png").is_file() and (PLAN / "gantt-plan.png").is_file())
md = (PLAN / "PLAN.md").read_text(encoding="utf-8") if (PLAN / "PLAN.md").is_file() else ""
check("B2 PLAN.md มี 'เสี่ยง' และ 'What-if'", "เสี่ยง" in md and "What-if" in md)
check("B2 PLAN.md อ้างทุกบล็อก", all(i in md for i in ids), f"ขาด: {[i for i in ids if i not in md]}")
for n, ok, d in res: print(("PASS" if ok else "FAIL"), n, d)
f = sum(not r[1] for r in res); print(f"\n{len(res)-f}/{len(res)} PASS"); sys.exit(1 if f else 0)
