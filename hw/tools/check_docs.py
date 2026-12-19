#!/usr/bin/env python3
"""ตรวจเอกสารระยะ A (A1–A4) ตามเกณฑ์คะแนน · ใช้: python3 hw/tools/check_docs.py (รันที่ root ของ repo)"""
import re
import sys
from pathlib import Path

DOCS = Path(__file__).resolve().parents[1] / "docs"
req = (DOCS / "REQUIREMENTS.md").read_text(encoding="utf-8")
TRACK = "A" if "hw-76a-vul8gd" in req else "B"

# ค่าขอบที่ต้องปรากฏใน REQUIREMENTS (คัดจากตารางค่าขอบของไฟล์โจทย์ + กติกากลาง)
COMMON = ["30 → รับ", "31", "5,242,880" if TRACK == "A" else "500 → รับ", "501" if TRACK == "B" else "5,242,881",
          "6 → ปฏิเสธ", "Retry-After: 60", "201", "9 → ปฏิเสธ", "**10 → รับ**", "NA",
          "date,unit,total,ok,warn,alert,invalid,error,ok_rate"]
TRACK_VALUES = {
    "A": ["r11_w1_p1", "r11_w2_p1", "r11_w3_p1", "r11_w4_p1", "r11_w1_p3", "r11_w1_p4", "r11_w1_p5",
          "r7_w1_p1", "r8_w1_p1", "r9_w1_p1", "r4_w1_p1", "r5_w1_p1", "r6_w1_p1",
          "r37_w1_p1", "r38_w1_p1", "r39_w1_p1", "r0_w0_p0", "r0_w1_p0", "r0_w1_p1", "r39_w3_p0",
          "69.9", "70.0", "70.1"],
    "B": ["[[REFUND:74:120]]", "[[REFUND:75:120]]", "[[REFUND:76:120]]", "[[ORDER:59:120]]", "[[ORDER:60:120]]",
          "[[ORDER:61:120]]", "[[ORDER:90:19]]", "[[ORDER:90:20]]", "[[ORDER:90:21]]", "`help`", "`helps`",
          "`help!!`", "[[PAYMENT:90:10]]", "[[REFUND:90:120]] hi", "[[BILLING:90:120]]",
          "59.9", "60.0", "60.1"],
}
SLO = {"A": ["500 ms", "70.0", "5.0"], "B": ["2000 ms", "15.0", "0.850", "0.050"]}
MIN_TC = {
    "A": [f"TC-R1-{i}" for i in range(1, 5)] + [f"TC-R2-{i}" for i in range(1, 4)]
    + [f"TC-R3-{i}" for i in range(1, 7)] + [f"TC-R4-{i}" for i in range(1, 6)] + ["TC-PRI-1", "TC-MOCK-1"],
    "B": [f"TC-R1-{i}" for i in range(1, 6)] + [f"TC-R2-{i}" for i in range(1, 4)]
    + [f"TC-R3-{i}" for i in range(1, 4)] + [f"TC-R4-{i}" for i in range(1, 5)] + ["TC-PRI-1", "TC-PRI-2", "TC-SSE-1"],
}

results = []


def check(name, ok, detail=""):
    results.append((name, ok, detail))


# A1 · User stories
us = (DOCS / "USER-STORIES.md").read_text(encoding="utf-8")
stories = re.split(r"^### (US-\d+)", us, flags=re.M)[1:]
ids = stories[0::2]
bodies = stories[1::2]
check("A1 ≥ 15 user stories", len(ids) >= 15, f"{len(ids)} เรื่อง")
no_prio = [i for i, b in zip(ids, bodies) if not re.search(r"\*\*ลำดับ:\*\* (Must|Should|Could)", b)]
check("A1 ทุกเรื่องมี Must/Should/Could", not no_prio, f"ขาด: {no_prio}")
no_role = [i for i, b in zip(ids, bodies) if not re.search(r"ในฐานะ \*\*(ผู้ส่งงาน|ผู้ตรวจทาน|ผู้ดูแลระบบ)\*\*", b)]
check("A1 ผู้ใช้เป็น 1 ใน 3 บทบาท", not no_role, f"ขาด: {no_role}")
no_src = [i for i, b in zip(ids, bodies) if "PROBLEM.md#L" not in b]
check("A1 ทุกเรื่องอ้างบทสัมภาษณ์", not no_src, f"ขาด: {no_src}")
must = [i for i, b in zip(ids, bodies) if "**ลำดับ:** Must" in b]

# A2 · Requirements
missing_br = [c for c in [f"G{i}" for i in range(1, 13)] + [f"R{i}" for i in range(1, 5)]
              if not re.search(rf"\| \*\*{c}\*\* \|", req)]
check("A2a BR G1–G12 R1–R4 ครบ 16", not missing_br, f"ขาด: {missing_br}")
missing_vals = [v for v in COMMON + TRACK_VALUES[TRACK] if v not in req]
check("A2a ค่าขอบตรงโจทย์ครบ", not missing_vals, f"ขาด: {missing_vals}")
nfr = set(re.findall(r"\| (NFR-\d+) \|", req))
check("A2b NFR ≥ 6", len(nfr) >= 6, f"{len(nfr)} ข้อ")
missing_slo = [v for v in SLO[TRACK] if v not in req]
check("A2b SLO + เกณฑ์คุณภาพตรงโจทย์", not missing_slo, f"ขาด: {missing_slo}")
trace = req.split("## 4.")[1] if "## 4." in req else ""
untraced = [m for m in must if not re.search(rf"\| {m} .*\| Must \| (FR|—)", trace)]
check("A2c ทุก Must อยู่ในตาราง Story → Req", not untraced, f"ขาด: {untraced}")

# A3 · Design
des = (DOCS / "DESIGN.md").read_text(encoding="utf-8")
blocks = re.findall(r"```mermaid\n(.*?)```", des, flags=re.S)
kinds = {k for b in blocks for k in ("flowchart", "erDiagram", "sequenceDiagram", "stateDiagram")
         if b.lstrip().startswith(k)}
check("A3a Mermaid 4 ภาพ (Architecture ER Sequence State)", len(kinds) == 4, f"{sorted(kinds)}")
check("A3b API contract + G3 G4 G5 G6", all(s in des for s in ["API contract", "(G4)", "(G5)", "G3", "G6", "Authorization: Bearer"]))
parts = [f"### ส่วนที่ {i}" for i in range(1, 6)]
check("A3c ข้อกำหนดของเว็บ 5 ส่วน", all(p in des for p in parts), f"ขาด: {[p for p in parts if p not in des]}")
testids = ["login-username", "login-password", "login-submit", "login-error", "submit-urgent", "submit-send",
           "submit-error", "result-row", "override-open", "override-status", "override-reason", "override-submit",
           "override-error", "report-date", "report-row", "report-export-csv", "telemetry-pending", "upstream-row",
           "build-stamp", "submit-files" if TRACK == "A" else "submit-text"] + ([] if TRACK == "A" else ["reply-draft"])
check("A3c data-testid ครบ", all(t in des for t in testids), f"ขาด: {[t for t in testids if t not in des]}")

# A4 · Test data + bugs
td = (DOCS / "TEST-DATA.md").read_text(encoding="utf-8")
missing_tc = [t for t in MIN_TC[TRACK] if f"| {t} |" not in td]
check("A4 TEST-DATA มีค่าขอบ R1–R4 ครบ (TC ขั้นต่ำของโจทย์)", not missing_tc, f"ขาด: {missing_tc}")
bugs = re.findall(r"^\| BUG-\d+ \|", (DOCS / "BUGS-SECRET.md").read_text(encoding="utf-8"), flags=re.M)
check("A4 BUGS-SECRET 3 บั๊ก", len(bugs) == 3, f"{len(bugs)}")

# ความยาวของสตริงทดสอบ G8 (นับ code point)
for s, n in [("แก้ผลด่วน", 9), ("แก้ผลด่วนจ", 10), ("แก้ผลด่วนจร", 11), ("abcdefghi", 9), ("abcdefghij", 10), ("abcdefghijk", 11)]:
    if s in td:
        check(f"G8 '{s}' ยาว {n}", len(s) == n, f"จริง {len(s)}")
if TRACK == "B":  # L ของข้อความในตาราง R1–R4 ต้องตรง
    for row in re.findall(r"^\| (TC-[A-Z0-9-]+) \| `([^`]*)` \|(?:[^|]*\|){3} (\d+) \|", td, flags=re.M):
        tc, text, L = row
        body = re.sub(r"^\[\[[A-Za-z_]+:\d{1,3}:\d{1,4}\]\] ?", "", text).strip()
        check(f"L ของ {tc}", len(body) == int(L), f"คาด {L} จริง {len(body)}")

width = max(len(r[0]) for r in results)
for name, ok, detail in results:
    print(f"{'PASS' if ok else 'FAIL'}  {name.ljust(width)}  {detail if not ok or detail.endswith(('เรื่อง', 'ข้อ')) else ''}")
fails = sum(1 for r in results if not r[1])
print(f"\nแทร็ก {TRACK}: {len(results) - fails}/{len(results)} PASS")
sys.exit(1 if fails else 0)
