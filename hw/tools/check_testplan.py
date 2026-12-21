#!/usr/bin/env python3
"""ตรวจ test/TEST-PLAN.md · รัน: python3 tools/check_testplan.py"""
import re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
plan = (ROOT / "test/TEST-PLAN.md").read_text(encoding="utf-8")
req = (ROOT / "docs/REQUIREMENTS.md").read_text(encoding="utf-8")

results = []
def check(name, ok, detail=""):
    results.append(ok)
    print(f"{'PASS' if ok else 'FAIL'} · {name}" + (f" · {detail}" if detail else ""))

m = re.search(r"^## [^\n]*รายการ Test Case[^\n]*\n.*?(?=^## |\Z)", plan, re.M | re.S)
tc_ids = re.findall(r"^\|\s*(TC-[A-Za-z0-9-]+)\s*\|", m.group(0), re.M) if m else []
check("TC >= 30", len(tc_ids) >= 30, f"{len(tc_ids)} ข้อ")
check("รหัส TC ไม่ซ้ำ", len(tc_ids) == len(set(tc_ids)) and bool(tc_ids))

td = ROOT / "docs/TEST-DATA.md"
if td.exists():
    td_ids = set(re.findall(r"^\|\s*(TC-[A-Za-z0-9-]+)\s*\|", td.read_text(encoding="utf-8"), re.M))
    miss = sorted(td_ids - set(tc_ids))
    check("ครบทุกรหัสใน TEST-DATA.md", not miss, f"{len(td_ids)} รหัส" + (f" · ขาด {miss}" if miss else ""))

reqs = set(re.findall(r"^\|\s*(FR-\d+)\s*\|", req, re.M))
reqs |= set(re.findall(r"^\|\s*\*\*([GR]\d+)\*\*\s*\|", req, re.M))
reqs = sorted(reqs)
t = re.search(r"^## [^\n]*Traceability[^\n]*\n.*?(?=^## |\Z)", plan, re.M | re.S)
tr = t.group(0) if t else ""
missing = []
for r in reqs:
    mm = re.search(rf"^\|\s*{r}\s*\|\s*(.*?)\s*\|\s*$", tr, re.M)
    if not (mm and "TC-" in mm.group(1)):
        missing.append(r)
check("ทุก FR/BR ใน Traceability มี TC", bool(reqs) and not missing,
      f"{len(reqs)} รายการ" + (f" · ขาด {missing}" if missing else ""))

e = re.search(r"^## [^\n]*Exit Criteria[^\n]*\n.*?(?=^## |\Z)", plan, re.M | re.S)
items = [l for l in (e.group(0).splitlines() if e else [])
         if re.match(r"\s*(\d+\.|-)\s", l) and re.search(r"\d", l.split(None, 1)[1])]
check("Exit Criteria มีตัวเลข >= 2 ข้อ", len(items) >= 2, f"{len(items)} ข้อ")

p = sum(results)
print(f"{p}/{len(results)} PASS")
sys.exit(0 if p == len(results) else 1)
