#!/usr/bin/env python3
"""สร้าง hw/plan/dag.png และ hw/plan/gantt-plan.png จาก blocks.json · ใช้: python3 hw/tools/make_plan_charts.py
ต้องมี matplotlib (pip install matplotlib) · เวลาตามแผน S=30 M=60 L=120 นาที · ทำงานขนานได้เมื่อ dependency เสร็จ"""
import json
from pathlib import Path
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
PLAN = Path(__file__).resolve().parents[1] / "plan"
blocks = json.loads((PLAN / "blocks.json").read_text(encoding="utf-8"))
MIN = {"S": 30, "M": 60, "L": 120}
by = {b["id"]: b for b in blocks}
start, end, level = {}, {}, {}
def calc(i):
    if i in end: return end[i]
    s = max([calc(d) for d in by[i]["depends_on"]], default=0)
    start[i] = s; end[i] = s + MIN[by[i]["size"]]
    level[i] = 1 + max([level[d] for d in by[i]["depends_on"]], default=-1)
    return end[i]
for b in blocks: calc(b["id"])
# DAG: แกน x = ระดับ · แกน y = ลำดับในระดับ
fig, ax = plt.subplots(figsize=(12, 6)); pos = {}; cnt = {}
for b in blocks:
    l = level[b["id"]]; cnt[l] = cnt.get(l, 0) + 1; pos[b["id"]] = (l, -cnt[l])
for b in blocks:
    x2, y2 = pos[b["id"]]
    for d in b["depends_on"]:
        x1, y1 = pos[d]; ax.annotate("", xy=(x2 - .12, y2), xytext=(x1 + .12, y1), arrowprops=dict(arrowstyle="->", color="#555"))
for i, (x, y) in pos.items():
    ax.text(x, y, f"{i}\n{by[i]['skill']} · {by[i]['size']}", ha="center", va="center", fontsize=8,
            bbox=dict(boxstyle="round", fc="#e8f0fe" if by[i].get("kind") != "review" else "#fde7e9", ec="#333"))
ax.set_axis_off(); ax.set_title("DAG of blocks (left → right = dependency order)")
ax.set_xlim(-.6, max(level.values()) + .6); ax.set_ylim(min(p[1] for p in pos.values()) - .8, 0)
fig.tight_layout(); fig.savefig(PLAN / "dag.png", dpi=120); plt.close(fig)
# Gantt
fig, ax = plt.subplots(figsize=(12, 5))
ids = [b["id"] for b in blocks][::-1]
ax.barh(ids, [end[i] - start[i] for i in ids], left=[start[i] for i in ids], color="#4a7bd1")
for i in ids: ax.text(end[i] + 3, i, f"{MIN[by[i]['size']]} นาที" if False else f"{MIN[by[i]['size']]} min", va="center", fontsize=8)
ax.set_xlabel("minutes from start (planned)"); ax.set_title(f"Gantt (plan) · critical path {max(end.values())} min")
fig.tight_layout(); fig.savefig(PLAN / "gantt-plan.png", dpi=120); plt.close(fig)
print("wrote", PLAN / "dag.png", PLAN / "gantt-plan.png", "· critical path", max(end.values()), "min")
