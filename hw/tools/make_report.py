#!/usr/bin/env python3
"""Generate plan/REPORT.md + plan/gantt-actual.png from agent-team/{ledger.jsonl,state.json}, plan/{blocks.json,PLAN.md} and raw results."""
import collections, json, re
from datetime import datetime
from pathlib import Path
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
HW = Path(__file__).resolve().parents[1]
led = [json.loads(l) for l in (HW/'agent-team/ledger.jsonl').read_text().splitlines() if l.strip()]
state = json.loads((HW/'agent-team/state.json').read_text())
blocks = json.loads((HW/'plan/blocks.json').read_text())
plan = (HW/'plan/PLAN.md').read_text()
ids = [b['id'] for b in blocks]
assert sorted(state['nodes']) == sorted(ids), 'state.json block ids != blocks.json'
planned = {m.group(1): int(m.group(2)) for m in re.finditer(r'^\| (B\d\d) \|[^|]*\|[^|]*\| *(\d+) *\|', plan, re.M)}
assert sorted(planned) == sorted(ids), planned
cp = int(re.search(r'เส้นทางวิกฤต = \*\*(\d+) นาที', plan).group(1))
t = datetime.fromisoformat
main = [r for r in led if r['run_id'] == state['run_id']]
t0 = min(t(r['ts_start']) for r in main)
rows = []
for b in blocks:
    rs = [r for r in main if r['node'].split('#')[0] == b['id']]
    s = min(t(r['ts_start']) for r in rs); e = max(t(r['ts_end']) for r in rs)
    rows.append(dict(id=b['id'], size=b['size'], plan=planned[b['id']], start=(s-t0).total_seconds()/60, end=(e-t0).total_seconds()/60,
                     calls=len(rs), tin=sum(r['input_tokens'] for r in rs), tout=sum(r['output_tokens'] for r in rs),
                     who=', '.join(sorted({r['account']+'/'+r['model'] for r in rs}))))
total = max(r['end'] for r in rows)
fig, ax = plt.subplots(figsize=(12, 5))
for r in rows[::-1]: ax.barh(r['id'], r['end']-r['start'], left=r['start'], color='#2e8b57')
ax.set_xlabel('minutes from first call (actual)'); ax.set_title(f"Gantt (actual) · run {state['run_id'][-4:]} · {total:.1f} min")
fig.tight_layout(); fig.savefig(HW/'plan/gantt-actual.png', dpi=100)
rounds = sorted({r['node'] for r in main if '#' in r['node']})
L = ['# REPORT · แผน vs จริง · แทร็ก B', '',
     '> สร้างด้วย `tools/make_report.py` จาก `agent-team/ledger.jsonl` `agent-team/state.json` `plan/blocks.json` `plan/PLAN.md`', '',
     f"บล็อก {ids[0]}–{ids[-1]} ใช้ run หลัก `{state['run_id']}` · รอบ review ที่บันทึกใน ledger: {', '.join(rounds) or 'ไม่มี'}", '',
     '| บล็อก | ขนาด | แผน (นาที) | จริง (นาที) | เริ่ม→จบ (นาที) | รอบเรียก | input tok | output tok | worker |', '|---|---|---:|---:|---|---:|---:|---:|---|']
L += [f"| {r['id']} | {r['size']} | {r['plan']} | {r['end']-r['start']:.1f} | {r['start']:.1f}→{r['end']:.1f} | {r['calls']} | {r['tin']} | {r['tout']} | {r['who']} |" for r in rows]
w = max(rows, key=lambda r: abs(r['end']-r['start']-r['plan'])); ov = max(rows, key=lambda r: (r['end']-r['start'])/r['plan'])
L += ['', '## บล็อกที่คลาดจากแผนมากที่สุด', '',
      f"- **{w['id']}** (ขนาด {w['size']}): แผน {w['plan']} นาที จริง {w['end']-w['start']:.1f} นาที ต่าง {w['end']-w['start']-w['plan']:+.1f} นาที · เหตุ: แผนประเมินตามขนาดงานของคน (S/M/L) แต่ agent ทำบล็อกนี้จบใน {w['calls']} ครั้งเรียก (output {w['tout']} token) ทุกบล็อกขนาด L จึงเร็วกว่าแผนมาก",
      f"- **{ov['id']}** ใช้เวลาใกล้หรือเกินแผนที่สุด: แผน {ov['plan']} นาที จริง {ov['end']-ov['start']:.1f} นาที · เหตุ: เป็นบล็อก review ที่วนแก้ {ov['calls']} ครั้งเรียก (งานและตรวจสลับกัน) มากกว่าบล็อกอื่นที่เรียกครั้งเดียว",
      '- รอบหน้า: ประเมินบล็อกเขียนโค้ดจากเวลาจริงในตารางนี้ และเผื่อเวลาให้รอบ review ตามจำนวนรอบแทนขนาดงาน']
L += ['', f"เวลาจริงของ run หลัก (wall-clock): **{total:.1f} นาที** เทียบเส้นทางวิกฤตตามแผน {cp} นาที (ผลรวมแผนรายบล็อก {sum(r['plan'] for r in rows)} นาที)", '',
      '![gantt-actual](gantt-actual.png)', '', '## ทุก run ที่ใช้ (ledger.jsonl)', '',
      '| run | ครั้ง | สำเร็จ | input tok | output tok | เวลารวม (วิ) |', '|---|---:|---:|---:|---:|---:|']
by = collections.defaultdict(list)
for r in led: by[r['run_id']].append(r)
row = lambda name, v: f"| {name} | {len(v)} | {sum(x['status']=='ok' for x in v)} | {sum(x['input_tokens'] for x in v)} | {sum(x['output_tokens'] for x in v)} | {sum(x['duration_s'] for x in v):.0f} |"
L += [row(k, v) for k, v in by.items()] + [row('**รวม**', led)]
L += ['', '## ตามบัญชี', '', '| บัญชี | ครั้ง | input tok | output tok |', '|---|---:|---:|---:|']
for a in sorted({r['account'] for r in led}):
    v = [r for r in led if r['account'] == a]
    L.append(f"| {a} | {len(v)} | {sum(x['input_tokens'] for x in v)} | {sum(x['output_tokens'] for x in v)} |")
L += ['', f"หมายเหตุ token: input tok ตามที่แต่ละ CLI บันทึก · ของ Codex รวมส่วนที่อ่านจาก cache ({sum(r['cached_input_tokens'] for r in led if r['cli']=='codex')} token) ส่วนของ Claude ไม่รวม จึงเทียบข้ามบัญชีตรง ๆ ไม่ได้"]
L += ['', '## รายการที่แก้เองหลังทดสอบ (นอก agent-team · โดยผู้ควบคุมเซสชัน)', '',
      '- P4: `train.py` (per_device_eval_batch_size=1 · val_metric = macro-F1 ของ category บน validation ไม่เกิน 40 แถว · ตัด max_steps ด้วย callback ที่ step 20 + constant_with_warmup · train-config เพิ่ม lora_rank epochs batch_size learning_rate) · `RUNBOOK-GPU.md` เขียนใหม่โดย agent-team run แยก (ฉบับแรกขาด recorder/evidence/credit)',
      '- P6: `exploration/common.mjs` (รอ redirect หลัง login) · `charter-4.mjs` (ใช้ reviewer1 override) · `tc.spec.ts` (ดู `test/failure-classification.json`) · `TC-LB-2` รอ 35 วิ · เพิ่ม `test/tools/make_bug_summary.py` `merge_bug1.py`',
      '- P5 (บนเครื่องเช่า): `uv pip install -U brotli` · `apt-get install gcc g++ python3-dev` · train ใช้ `CUDA_VISIBLE_DEVICES=0` · `train.py` collate เอง · eval 100 แถว/100 step · `run_failover.py` kill PID ทุกตัวบน GPU1 · `run_load.sh` เพิ่ม `pkill -9 -f "VLLM::EngineCore"` · `training.csv` ใช้ `item[\'id\']` · เพิ่ม `web_batch.py` `e2e_report.py` · เพิ่ม val eval (`--validation`)',
      '- P7: `tools/build_serving_summary.py` `make_p7_docs.py` `make_report.py` `make_delivery.py` `selfcheck.py`',
      '', '## ข้อบกพร่องระหว่างทาง (รายงานตามจริง)', '',
      '- setup บนเครื่องเช่าล้มหลายรอบ (brotli · ไม่มี gcc · DataParallel) → เทรนเริ่มใหม่ 4 ครั้ง เสียราว 25 นาที (ตามบันทึกของผู้ควบคุมเซสชัน ไม่ได้คำนวณจากไฟล์ดิบ)',
      '- train ใช้ GPU เดียว ไม่ใช่ 2 GPU',
      '- `fuser` ไม่ฆ่า vLLM EngineCore → load รอบแรกล้ม · แก้แล้วรันใหม่',
      '- failover มีสตรีมขาดตอนปิด GPU1 ทำให้ความจุ failover = 0 ตามเกณฑ์ (ดู `results/serving/SERVING.md`)',
      '- `gpu-failover.gif` ตัวแรกส่งเว็บก่อน kill → อัดใหม่หลัง failover run ขณะ 8002 ยัง down (ไม่ใช่ระหว่างช่วง 90 วิ)',
      '- val eval รอบหลังรันโดยไม่มี dashboard capture (ตั้ง PHASE=serve) · เฟรม eval จึงมีน้อย',
      '- ความจุ c1 ต่ำเพราะตั้ง max-num-seqs 1',
      '- ไม่มี Billing CSV จากหน้าเว็บ ใช้ใบแจ้งหนี้จาก API (ดู `results/cost.md`)',
      '- รอบ TC แรกมีข้อที่ล้มจากสคริปต์/แผนทดสอบ (ไม่ใช่เว็บ · ดู `test/failure-classification.json`)']
(HW/'plan/REPORT.md').write_text('\n'.join(L)+'\n', encoding='utf-8'); print('ok', total)
