#!/usr/bin/env python3
"""Generate hw/DELIVERY.md from raw files (REQUIREMENTS, TEST-PLAN, tc-results-final.json, BUG-HUNT, results/**)."""
import collections, csv, json, re, sys
from pathlib import Path
HW = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HW/'app/ai/eval'))
from score_val import score, load_jsonl  # noqa: E402
req = (HW/'docs/REQUIREMENTS.md').read_text(encoding='utf-8')
plan = (HW/'test/TEST-PLAN.md').read_text(encoding='utf-8')


def results(path):
    out = {}
    def walk(s):
        for sp in s.get('specs', []):
            m = re.match(r'(TC-[A-Z0-9-]+)', sp['title'])
            if m: out[m.group(1)] = 'ผ่าน' if sp['ok'] and all(t['status'] == 'expected' for t in sp['tests']) else 'ข้าม' if all(t['status'] == 'skipped' for t in sp['tests']) else 'ไม่ผ่าน'
        for c in s.get('suites', []): walk(c)
    for s in json.loads(path.read_text(encoding='utf-8'))['suites']: walk(s)
    return out


status = results(HW/'test/evidence/tc-run/tc-results-final.json')
cases = plan.split('## 3. รายการ Test Case', 1)[1].split('## 4. Traceability', 1)[0]
prio = dict(re.findall(r'^\| (TC-[A-Z0-9-]+) \|.*\| (Must|Should|Could) \|[^|]*\|\s*$', cases, re.M))
assert len(prio) == len(status), (len(prio), len(status))
sec = plan.split('## 4. Traceability', 1)[1].split('## 5.', 1)[0]
trace = {k: re.findall(r'TC-[A-Z0-9-]+', v) for k, v in re.findall(r'^\| ((?:FR-|G|R|NFR-)\d+) \| (.+) \|$', sec, re.M)}
us = re.findall(r'^\| (US-\d+) ([^|]*)\| (\w+) \| ([^|]*)\| ([^|]*)\| ([^|]*)\|', req, re.M)
ok = sum(v == 'ผ่าน' for v in status.values())
mock = [t for t in status if t != 'TC-ML-2']
mock_ok = sum(status[t] == 'ผ่าน' for t in mock)
must = [t for t in status if prio[t] == 'Must']; must_ok = sum(status[t] == 'ผ่าน' for t in must)
edge = [t for t in status if re.match(r'TC-(R[1-4]|G\d+|PRI)-', t)] + ['TC-NFR-4']
edge_ok = sum(status[t] == 'ผ่าน' for t in edge)
need = [f'FR-{i:02d}' for i in range(1, 16)] + [f'G{i}' for i in range(1, 13)] + [f'R{i}' for i in range(1, 5)]
uncovered = [k for k in need if not any(status.get(t) in ('ผ่าน', 'ไม่ผ่าน') for t in trace.get(k, []))]
sm = json.loads((HW/'results/serving/summary-original.json').read_text())['capacity']
mc = json.loads((HW/'results/train/model-card.json').read_text())
b = score(load_jsonl(HW/'results/quality/baseline-val.jsonl')); t = score(load_jsonl(HW/'results/quality/trained-val.jsonl'))
cost = sum(float(r['amount_usd']) for r in csv.DictReader((HW/'results/vast_billing.csv').open()))
caught = re.search(r'จับได้ (\d/3)', (HW/'test/BUG-HUNT.md').read_text(encoding='utf-8')).group(1)
bugrun = results(HW/'test/evidence/bughunt/tc-results-bug-mode.json')
nbug = sum(v == 'ไม่ผ่าน' for v in bugrun.values())
cls = json.loads((HW/'test/failure-classification.json').read_text(encoding='utf-8'))
kinds = collections.Counter(v['category'] for v in cls.values())
frames = len(list((HW.parents[1]/'ev-b/evidence/live/timelapse/frames').glob('eval_*.jpg')))
failed = [k for k, v in status.items() if v != 'ผ่าน']
known = {r['request_id'] for f in ('quality/predictions', 'quality/baseline_predictions', 'quality/trained-val', 'quality/baseline-val', 'serving/loadgen_raw') for r in load_jsonl(HW/f'results/{f}.jsonl')}
extra = {l.split('|')[0] for l in (HW/'results/serving/nginx_access.log').read_text(encoding='utf-8').splitlines()} - known
e2e = sum(x in (HW/'results/deploy/E2E.md').read_text(encoding='utf-8') for x in extra)
exit_rows = [
    ('1. TC ผ่าน ≥ 95% ของชุด mock (ไม่รวม TC-ML-2)', f'{mock_ok}/{len(mock)} = {100*mock_ok/len(mock):.1f}%', mock_ok/len(mock) >= .95),
    ('2. TC ระดับ Must ผ่าน 100%', f'{must_ok}/{len(must)}', must_ok == len(must)),
    ('3. บั๊ก High/Critical ค้าง = 0', f'TC ที่ไม่ผ่านในรอบสุดท้าย: {", ".join(failed) or "ไม่มี"}', not failed),
    ('4. ค่าขอบ R1–R4 · G1–G12 ผ่าน 100% และ 30 ข้อความจบใน 60 วิ', f'{edge_ok}/{len(edge)}', edge_ok == len(edge)),
    ('5. ทุก FR/G/R มี TC ที่รันแล้ว', f'ไม่ครอบคลุม: {", ".join(uncovered) or "ไม่มี"} ({len(need)} รายการ)', not uncovered)]
L = ['# DELIVERY · SupportTriage (แทร็ก B · ข้อ 5) · เลขผู้สอบ 76', '',
     '> สร้างด้วย `tools/make_delivery.py` จากไฟล์ดิบ (REQUIREMENTS · TEST-PLAN · `test/evidence/tc-run/tc-results-final.json` · BUG-HUNT · `results/**`)', '',
     '## สรุปผู้บริหาร', '',
     f"- เว็บ SupportTriage (โหมดจำลอง): TC ผ่าน {ok}/{len(status)} (TC-BUG-1 ใช้ผลจากเว็บ BUG_MODE=1)",
     f"- โมเดล {mc['base_model']} + {mc['method']} (เทรน {mc['train_seconds']:.0f} วิ): validation macro_f1_category {t['macro_f1_category']:.3f} เทียบ baseline {b['macro_f1_category']:.3f} · acc_intent {t['acc_intent']} เทียบ {b['acc_intent']}",
     f"- Serving บน 2× RTX 3090: ความจุ c1={sm['c1']} · c2={sm['c2']} · c3={sm['c3']} · failover={sm['failover']} (ไม่ผ่านเกณฑ์ error rate)",
     f"- ค่าเช่า GPU {cost:.3f} USD (ใบแจ้งหนี้ API ของ Vast)",
     f"- Bug hunt (BUG_MODE=1): จับได้ {caught} (TC ล้ม {nbug} ข้อ · ผลดิบใน `test/evidence/bughunt/`)", '',
     '## ตาราง Story → Req → TC → ผล', '', '| Story | ลำดับ | FR | BR | TC (ผ่าน/ทั้งหมด) | ผล |', '|---|---|---|---|---|---|']
for sid, name, pr, fr, br, _ in us:
    keys = fr.split() + [x for x in br.split() if x != '—']
    tcs = sorted({x for k in keys for x in trace.get(k, [])})
    p = sum(status.get(x) == 'ผ่าน' for x in tcs)
    L.append(f"| {sid} {name.strip()} | {pr} | {fr.strip()} | {br.strip()} | {p}/{len(tcs)} | {'ผ่าน' if tcs and p == len(tcs) else 'ไม่ครบ'} |")
L += ['', 'รายชื่อ TC ต่อ requirement อยู่ใน `test/TEST-PLAN.md` หัวข้อ Traceability · ผลราย TC และ GIF อยู่ใน `test/TEST-REPORT.md`', '',
      '## ผล Serving (`results/serving/summary.json`)', '', '| config | ความจุ |', '|---|---:|'] + [f'| {k} | {v} |' for k, v in sm.items()]
L += ['', 'รายละเอียด: `results/serving/SERVING.md` · เทียบโมเดล: `results/train/COMPARE.md` · ค่าใช้จ่าย: `results/cost.md` · แผน vs จริง: `plan/REPORT.md`', '',
      '## ข้อบกพร่อง / สิ่งที่ยังไม่ผ่าน (รายงานตามจริง)', '',
      f"- ความจุ failover = {sm['failover']}: สตรีมที่กำลังวิ่งบน 8002 ขาดตอนปิด GPU1 ทำให้ error rate ในหน้าต่างวัดเกิน 1% (หลังวินาที 40 ไม่มี error · ดู SERVING.md)",
      f"- ความจุ c1 = {sm['c1']} เพราะตั้ง max-num-seqs 1",
      '- train ใช้ GPU เดียว ไม่ใช่ 2 GPU',
      '- setup ล้มหลายรอบ (brotli · ไม่มี gcc · DataParallel) → เทรนเริ่มใหม่ 4 ครั้ง เสียราว 25 นาที (บันทึกของผู้ควบคุมเซสชัน)',
      '- `fuser` ไม่ฆ่า vLLM EngineCore → load รอบแรกล้ม · แก้แล้วรันใหม่',
      '- `gpu-failover.gif` อัดใหม่หลัง failover run ขณะ 8002 ยัง down ไม่ใช่ระหว่าง 90 วิของการทดสอบ',
      '- `results/serving/summary.json` แปลงเป็น schema ของโจทย์ด้วย `tools/make_schema_files.py` หลังลบเครื่อง (คำนวณจาก `loadgen_raw` เดิม ไม่ได้วัดใหม่ · ความจุเท่าเดิม) · ฉบับก่อนแปลงเก็บเป็น `summary-original.json` · sha256 ของ `summary.json` จึงไม่ตรงกับที่บันทึกใน heartbeat',
      '- `gpu-e2e.gif` เห็นเฉพาะหน้า `/telemetry` ไม่เห็นหน้าส่งรายการและผลราย `request_id`',
      '- GIF ฉาก GPU ตัดให้เหลือ 20 วิ ความเร็วเดิม (`gpu-failover` วินาที 5–25 · อีก 2 ไฟล์วินาที 0–20) · ฉบับเต็มอยู่ในประวัติ git ก่อน commit นี้ · `TC-FR06-1.gif` เติมขอบขาวจากกว้าง 720 เป็น 960 px',
      '- เวลาใน `loadgen_raw` เป็นเลขวินาที epoch ไม่ใช่ข้อความ ISO',
      '- `gpu-load.gif`: ตัวนับของทั้งสอง upstream คงที่ เพราะ loadgen ยิงตรงที่ NGINX ไม่ผ่านเว็บ ตัวนับในหน้า `/telemetry` นับเฉพาะงานของเว็บ',
      '- โหลด c1–c3 ใช้ข้อความจากชุด validation 520 ข้อความ ไม่ใช่ชุดวัดผลลับตาม `ORDER` · failover ใช้ชุดวัดผลลับ',
      '- `build-stamp` บนเครื่องเช่าแสดงรหัส commit เป็น `unknown` (ไม่ได้ส่งค่า commit เข้า container)',
      '- `results/deploy/E2E.md` มี 20 รายการ (โจทย์ให้ 10 รายการแรกของ `ORDER`)',
      '- `COMPARE.md` ไม่มี `id` ของชุดวัดผลลับที่ผิด เพราะดูครบแล้วไม่พบ (โจทย์ขออย่างน้อย 3)',
      '- เพิ่มหลังลบเครื่องจากไฟล์ดิบเดิม: `curves.png` · `nginx*.conf` ใน `results/serving/` (สำเนาจาก `app/ai/serve/`) · จำนวนต่อหมวดใน `DATA-CARD.md` · `DATA-CARD.md` ที่แก้มี sha256 ไม่ตรงกับ heartbeat · ฉบับเดิมอยู่ที่ `DATA-CARD-original.md`',
      '- `train-config.json` คงฉบับที่เขียนบนเครื่องเช่า (sha256 ตรงกับ heartbeat) จึงไม่มีช่อง `gpus` (ใช้ 1 ใบ) และ `selected_checkpoint` (ใช้ adapter ที่ step สุดท้าย · ดู `model-card.json`)',
      f'- timelapse ช่วง eval มี {frames} เฟรม · val eval รอบหลังรันโดยไม่มี capture (PHASE=serve)',
      '- ไม่มีไฟล์ Billing CSV จากหน้าเว็บ Vast · ใช้ใบแจ้งหนี้จาก API',
      f"- รอบ TC แรกมี {len(cls)} ข้อล้มจากสคริปต์/แผนทดสอบ ({' · '.join(f'{k} {v}' for k, v in kinds.items())}) ไม่ใช่เว็บ",
      f'- K7: `nginx_access.log` มี {len(extra)} request_id ที่ไม่อยู่ในไฟล์ผล predictions/loadgen (ในนี้ {e2e} รายการตรงกับตารางใน `results/deploy/E2E.md`) จึงไม่ 1:1 สมบูรณ์ · ฝั่งไฟล์ผลพบใน nginx ครบ',
      '- K12 ใน PLAN.md ไม่มีนิยาม จึงไม่ได้ตรวจ · clone ใหม่จาก tag `hw-final` รุ่นก่อนหน้า → health 200 ใน 32 วิ (จับเวลาบนเครื่องผู้สอบ · `selfcheck.py` ไม่ได้ตรวจข้อนี้)', '',
      '## ข้อสรุปตาม Exit Criteria (TEST-PLAN ข้อ 5)', '', '| เกณฑ์ | ผล | ผ่าน |', '|---|---|---|']
L += [f"| {a} | {v} | {'PASS' if p else 'FAIL'} |" for a, v, p in exit_rows]
L += ['', f"**ข้อสรุป: {'ส่งมอบได้' if all(p for *_, p in exit_rows) else 'ส่งมอบไม่ได้'}** ตาม Exit Criteria ทั้ง {len(exit_rows)} ข้อ (โหมดจำลอง) · ส่วน Serving บน GPU ตัดสินแยก: c1–c3 มีขั้นที่ผ่าน SLO · กรณี failover ไม่ผ่าน"]
(HW/'DELIVERY.md').write_text('\n'.join(L)+'\n', encoding='utf-8'); print('ok', ok, len(status), must_ok, len(must), edge_ok, len(edge), uncovered, caught, nbug, len(cls), kinds, len(us))
