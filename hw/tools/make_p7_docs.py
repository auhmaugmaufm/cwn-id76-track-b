#!/usr/bin/env python3
"""Generate results/train/model-card.json, results/cost.md, results/train/COMPARE.md, results/serving/SERVING.md from raw files only.
Usage: python3 tools/make_p7_docs.py [--weights DIR] [--ev DIR]"""
import argparse, collections, csv, hashlib, json, re
import sys
from datetime import datetime, timezone
from pathlib import Path
HW = Path(__file__).resolve().parents[1]; R = HW/'results'; S = R/'serving'
sys.path.insert(0, str(HW/'app/ai/eval'))
from score_val import score, load_jsonl  # noqa: E402
ap = argparse.ArgumentParser()
ap.add_argument('--weights', default=str(HW.parents[1]/'scratch/weights-b/weights'))
ap.add_argument('--ev', default=str(HW.parents[1]/'ev-b/evidence/live'))
A = ap.parse_args()
GEN = '> สร้างด้วย `tools/make_p7_docs.py`'
iso = lambda x: datetime.fromtimestamp(x, timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def write(path, lines):
    path.write_text('\n'.join(lines) + '\n', encoding='utf-8')


def model_card():
    cfg = json.loads((R/'train/train-config.json').read_text())
    f = Path(A.weights)/'adapter.tar.gz'
    sha = hashlib.sha256(f.read_bytes()).hexdigest()
    hb = (Path(A.ev)/'heartbeat.jsonl').read_text()
    assert sha in hb, 'adapter sha not found in heartbeat.jsonl'
    mc = {'tag': cfg['tag'], 'base_model': cfg['base_model'], 'method': cfg['method'].lower(), 'train_seconds': cfg['elapsed_seconds'], 'best_epoch': float(min(csv.DictReader((R/'train/val-log.csv').open()), key=lambda r: float(r['val_loss']))['epoch']), 'selected_checkpoint': f"adapter at final step {cfg['max_steps']} (no best-checkpoint selection)",
          'files': [{'name': 'weights/adapter.tar.gz', 'sha256': sha, 'bytes': f.stat().st_size}]}
    (R/'train/model-card.json').write_text(json.dumps(mc, indent=2) + '\n')
    return mc


def cost():
    s = json.loads((R/'cost-src/vast_instance_start.json').read_text())
    e = json.loads((R/'cost-src/vast_instance_end.json').read_text())
    acc = json.loads((R/'cost-src/vast_account.json').read_text())
    destroyed = (R/'cost-src/instances_empty.txt').read_text().splitlines()[0].strip()
    rows = list(csv.DictReader((R/'vast_billing.csv').open()))
    total = sum(float(r['amount_usd']) for r in rows)
    hrs = e['duration']/3600; est = s['dph_total']*hrs
    spent = -acc['total_spend'] - acc['other_instances_invoice_usd']
    kind = lambda r: ('GPU' if ' GPU ' in r['description'] else 'disk' if 'storage' in r['description'] else 'รับข้อมูล' if 'download' in r['description'] else 'ส่งข้อมูล')
    by = {kind(r): float(r['amount_usd']) for r in rows}
    L = ['# ค่าใช้จ่าย Vast.ai · แทร็ก B', '',
         GEN + ' จาก `results/vast_billing.csv` และ `results/cost-src/`',
         '> **หมายเหตุ:** ไม่มีไฟล์ Billing CSV จากหน้าเว็บ Vast · `vast_billing.csv` สร้างจาก `vastai show invoices --raw` (API ของ Vast) ไม่ใช่ไฟล์ export จากหน้าเว็บ', '',
         '| รายการ | ค่า |', '|---|---|',
         f"| instance id | {s['id']} |", f"| ป้าย | {s['label']} |",
         f"| GPU | {s['num_gpus']}× {s['gpu_name']} ({s['geolocation']}) |",
         f"| $/ชม. (dph_total) | {s['dph_total']:.4f} |", f"| disk | {s['disk_space']:.0f} GB |",
         f"| เริ่ม (UTC · start_date ใน start.json) | {iso(s['start_date'])} |",
         f"| จบ (UTC · destroy จาก instances_empty.txt) | {destroyed} |",
         f"| เวลาใช้งาน (duration ใน end.json) | {hrs:.3f} ชม. |",
         f"| ค่า GPU | {by.get('GPU', 0):.3f} USD |", f"| ค่า disk | {by.get('disk', 0):.3f} USD |",
         f"| ค่ารับส่งข้อมูล | {by.get('รับข้อมูล', 0) + by.get('ส่งข้อมูล', 0):.3f} USD |",
         '| เครื่องที่เปิดไม่ขึ้น | ไม่มี (ใบแจ้งหนี้ของแทร็ก B มี instance เดียว) |', '',
         '## แถวใบแจ้งหนี้', '', '| รายการ | จำนวน | อัตรา | USD |', '|---|---:|---:|---:|']
    for r in rows:
        L.append(f"| {' '.join(r['description'].split())} | {r['quantity']} | {r['rate']} | {float(r['amount_usd']):.3f} |")
    L += ['', f'**รวม {total:.3f} USD**', '',
          f"ตรวจไขว้ 1: ยอดใช้จ่ายของบัญชี (total_spend {-acc['total_spend']:.4f} หักใบแจ้งหนี้ instance อื่น {acc['other_instances_invoice_usd']:.4f}) = {spent:.4f} USD ต่างจากใบแจ้งหนี้ {abs(spent-total)/total*100:.2f}%",
          '',
          f"ตรวจไขว้ 2: `dph_total × duration` = {est:.4f} USD ต่างจากใบแจ้งหนี้ {abs(est-total)/total*100:.1f}% · ใบแจ้งหนี้คิดเวลา GPU {next(r['quantity'] for r in rows if kind(r) == 'GPU')} ชม. (end.json บันทึก {hrs:.3f} ชม. ก่อน destroy) และรวมค่ารับส่งข้อมูลที่ dph_total ไม่รวม · ใช้ใบแจ้งหนี้เป็นค่าจริง", '',
          f"credit คงเหลือ ณ {acc['captured_utc']}: {acc['credit']:.4f} USD"]
    write(R/'cost.md', L)
    return total


def compare():
    rows = {m: load_jsonl(R/f'quality/{m}-val.jsonl') for m in ('baseline', 'trained')}
    out = {m: score(v) for m, v in rows.items()}
    text = {r['id']: r['text'] for r in csv.DictReader((R/'quality/val_manifest.csv').open(encoding='utf-8'))}
    cfg = json.loads((R/'train/train-config.json').read_text())
    tl = list(csv.DictReader((R/'train/train-log.csv').open()))
    vl = list(csv.DictReader((R/'train/val-log.csv').open()))
    n = len(rows['trained'])
    L = [f'# COMPARE · baseline vs trained (ชุด validation {n} ข้อความ ที่มีเฉลย)', '',
         GEN + ' จาก `results/quality/{baseline,trained}-val.jsonl` · คำนวณด้วย `app/ai/eval/score_val.py` · ชุดลับไม่มีเฉลย จึงไม่ใช้ตัดสินความผิด', '',
         '| ตัวชี้วัด | baseline | trained | ต่าง |', '|---|---:|---:|---:|']
    for k, fmt in (('macro_f1_category', '.3f'), ('acc_intent', '.1f'), ('json_valid_pct', '.1f')):
        L.append(f"| {k} | {out['baseline'][k]:{fmt}} | {out['trained'][k]:{fmt}} | {out['trained'][k]-out['baseline'][k]:+{fmt}} |")
    errs = []
    for r in rows['trained']:
        a = r.get('answer') or {}; t = r['truth']
        got = (a.get('category'), a.get('intent'))
        if got != (t['category'], t['intent']): errs.append((r['id'], t, got))
    L += ['', f'## แถว validation ที่ trained ผิด (ทั้งหมด {len(errs)} จาก {n} · เทียบกับเฉลยของชุดข้อมูล)', '',
          '| id | ข้อความ | เฉลย (category/intent) | trained ตอบ | กลุ่มสาเหตุ |', '|---|---|---|---|---|']
    groups = collections.Counter()
    for i, t, (c, it) in errs[:10]:
        g = 'สับสนข้ามหมวด' if c != t['category'] else 'หมวดถูก แต่เจตนาใกล้เคียงกันสับสน'
        groups[g] += 1
        L.append(f"| {i} | {text[str(i)].replace('|', '/')} | {t['category']}/{t['intent']} | {c}/{it} | {g} |")
    L += ['', 'สรุปกลุ่มสาเหตุ (จัดจากคู่ เฉลย→ทำนาย ไม่ได้วิเคราะห์เชิงความหมายทุกข้อ):', '']
    L += [f'- {g}: {c} แถว' for g, c in groups.most_common()]
    ps = load_jsonl(R/'quality/predictions.jsonl')
    L += ['', '## ชุดวัดผลลับ (ดูด้วยตา)', '',
          f'ผู้ช่วย AI (Claude) ของผู้สอบอ่านข้อความครบ {len(ps)} ข้อความเทียบกับ `category`/`intent` ใน `results/quality/predictions.jsonl` · **ไม่พบรายการที่ตัดสินได้ว่าหมวดหรือเจตนาผิด** จึงไม่มี `id` ให้ระบุ (โจทย์ขออย่างน้อย 3) · ไม่ใส่ `id` ที่ไม่เชื่อว่าผิด',
          '', f"ข้อจำกัดที่เห็นใน `reply`: {sum(not p['answer']['reply'].rstrip().endswith(('.', '!', '?')) for p in ps)} จาก {len(ps)} รายการไม่จบด้วยเครื่องหมายจบประโยค (ข้อความถูกตัดราว 300 ตัวอักษร) · ไม่นับเป็นการจำแนกผิด"]
    pts = []
    for v in vl:
        s = int(v['step'])
        w = [float(r['train_loss']) for r in tl if s-100 < int(r['step']) <= s]
        pts.append((s, float(v['epoch']), sum(w)/len(w), float(v['val_loss'])))
    best = min(pts, key=lambda p: p[3]); first, last = pts[0], pts[-1]
    L += ['', '## Overfitting (train_loss เฉลี่ย 100 step ก่อนจุดวัด เทียบ val_loss ที่ step เดียวกัน)', '',
          f"เทรน {cfg['epochs']} epoch ({cfg['max_steps']} step) · val_loss คำนวณจากตัวอย่าง validation 100 แถวทุก 100 step", '',
          '| step | epoch | train_loss | val_loss |', '|---:|---:|---:|---:|']
    L += [f'| {s} | {e:g} | {a:.3f} | {b:.3f} |' for s, e, a, b in pts]
    L += ['', f'- train_loss เฉลี่ยลดจาก {first[2]:.3f} เป็น {last[2]:.3f} · val_loss ลดจาก {first[3]:.3f} เป็น {last[3]:.3f} · ต่ำสุดที่ step {best[0]} ({best[3]:.3f})',
          f'- val_loss จุดสุดท้ายสูงกว่าจุดต่ำสุด {last[3]-best[3]:.3f} · ช่องว่าง val_loss − train_loss ที่จุดสุดท้าย = {last[3]-last[2]:.3f} → ยังไม่เห็นสัญญาณ overfitting ชัดเจนในช่วงที่เทรน', '',
          '## ข้อเสนอ', '',
          '- เพิ่มตัวอย่างเทรนของคู่เจตนาที่สับสนในตารางข้างบน แล้ววัดซ้ำบน validation',
          '- val_loss แทบคงที่ในช่วงท้าย: ถ้าเทรนรอบหน้าให้ตั้ง early stopping จาก val_loss เพื่อลดเวลาเช่า GPU']
    write(R/'train/COMPARE.md', L)
    return out, len(errs)


def failover_stats():
    tl = json.loads((S/'failover_timeline.json').read_text())
    t0 = datetime.fromisoformat(tl['t0_utc'].replace('Z', '+00:00')).timestamp()
    rows = load_jsonl(S/'failover_raw.jsonl')
    bad = [r for r in rows if r.get('status') != 200 or r.get('error')]
    off = sorted(r['t_end'] - t0 for r in bad)
    return {'requests': len(rows), 'errors': len(bad), 'before40': sum(x <= 40 for x in off), 'after40': sum(x > 40 for x in off),
            'first': off[0] if off else None, 'last': off[-1] if off else None,
            'kinds': dict(collections.Counter(r.get('error') or f"http_{r.get('status')}" for r in bad)), 'n': tl['n_users']}


def serving():
    d = json.loads((S/'summary-original.json').read_text()); cap = d['capacity']
    lv = collections.defaultdict(list)
    for l in d['levels']: lv[l['config']].append(l)
    serve = (HW/'app/ai/serve/serve.sh').read_text()
    flag = lambda name: re.search(rf'--{name} (\S+)', serve).group(1)
    seqs = dict(re.findall(r'^\s*(c\d)\) launch 0 \d+ (\d+)', serve, re.M))
    L = ['# SERVING · ความจุผู้ใช้พร้อมกัน · แทร็ก B', '',
         GEN + ' จาก `results/serving/summary.json` · `summary-original.json` · `failover_raw.jsonl` · `failover_timeline.json`',
         '> เกณฑ์ผ่านต่อขั้น (`app/ai/loadgen/summarize.py`): p95 `ttft_ms` ≤ 2000 · p5 `speed_tps` ≥ 15 · error rate < 1% · นับคำขอที่เริ่มในช่วงวินาที 10–70 ของขั้น', '',
         '## ค่าที่ตั้ง', '', '| config | GPU | max-num-seqs | NGINX upstream |', '|---|---:|---:|---|',
         f"| c1 | 1 | {seqs['c1']} | 127.0.0.1:8001 |", f"| c2 | 1 | {seqs['c2']} | 127.0.0.1:8001 |", f"| c3 | 2 | {seqs['c3']} | 8001 + 8002 (least_conn) |", '',
         f"ทุก config: vLLM · max-model-len {flag('max-model-len')} · gpu-memory-utilization {flag('gpu-memory-utilization')} · LoRA adapter `trained`", '',
          f"NGINX (`results/serving/nginx*.conf` สำเนาจาก `app/ai/serve/`): ทุก upstream `{' / '.join(sorted(set(re.findall(r'max_fails=[0-9]+ fail_timeout=[0-9a-z]+', (S/'nginx.conf').read_text()))))}`", '',
          '> ข้อความที่ใช้ยิงโหลด c1–c3 มาจากชุด validation 520 ข้อความ ไม่ใช่ชุดวัดผลลับตาม `ORDER` ที่โจทย์กำหนด · failover ใช้ชุดวัดผลลับ', '',
         '## ความจุ', '', '| config | ความจุ (n สูงสุดที่ผ่าน) |', '|---|---:|']
    L += [f'| {k} | {cap[k]} |' for k in ('c1', 'c2', 'c3', 'failover')]
    L += ['', f"- c2 ÷ c1 = {cap['c2']/cap['c1']:.2f}", f"- c3 ÷ c2 = {cap['c3']/cap['c2']:.2f}", '']
    for k in ('c1', 'c2', 'c3', 'failover'):
        L += [f'## {k}', '', '| n | requests | p95 ttft (ms) | p5 speed (tok/s) | tok/s รวม | rps | error rate | ผ่าน |', '|---:|---:|---:|---:|---:|---:|---:|---|']
        L += [f"| {l['n']} | {l['requests']} | {l['p95_ttft_ms']:.0f} | {l['p5_speed_tps']:.1f} | {l['tokens_per_s']:.0f} | {l['throughput_rps']:.2f} | {l['error_rate']*100:.2f}% | {'ผ่าน' if l['pass'] else 'ไม่ผ่าน'} |" for l in lv[k]]
        L.append('')
    at = lambda k, n: next(l for l in lv[k] if l['n'] == n)
    nxt = lambda k: next(l for l in sorted(lv[k], key=lambda x: x['n']) if l['n'] > cap[k])
    top = lambda k: max(l['tokens_per_s'] for l in lv[k])
    c1f, c2f, c3f = nxt('c1'), nxt('c2'), nxt('c3'); fo = failover_stats()
    L += ['## คอขวด (จากตัวเลขข้างบน)', '',
          f"- c1: คิวของ max-num-seqs {seqs['c1']} · rps คงที่ {at('c1', 1)['throughput_rps']:.2f}→{c1f['throughput_rps']:.2f} ขณะที่ p95 ttft โตจาก {at('c1', cap['c1'])['p95_ttft_ms']:.0f} ms (n={cap['c1']}) เป็น {c1f['p95_ttft_ms']:.0f} ms (n={c1f['n']}) · คำขอรอคิวทีละหนึ่ง",
          f"- c2: GPU ใบเดียวอิ่ม · tok/s สูงสุด {top('c2'):.0f} · ที่ n={c2f['n']} p5 speed เหลือ {c2f['p5_speed_tps']:.1f} tok/s (ต่ำกว่า 15) ส่วน p95 ttft {c2f['p95_ttft_ms']:.0f} ms ยังไม่เกิน",
          f"- c3: สองใบ tok/s สูงสุด {top('c3'):.0f} ({top('c3')/top('c2'):.2f}× ของ c2) · ที่ n={c3f['n']} p5 speed {c3f['p5_speed_tps']:.2f} tok/s ตกเกณฑ์เช่นกัน → คอขวดคือความเร็วสร้าง token ต่อผู้ใช้", '',
          '## Failover (ปิด GPU1 ที่วินาที 30)', '',
          f"- ผู้ใช้ {fo['n']} คน · คำขอทั้งหมด {fo['requests']} · ล้ม {fo['errors']} ({', '.join(f'{k} {v}' for k, v in fo['kinds'].items())})",
          f"- คำขอที่ล้มจบในช่วงวินาที {fo['first']:.1f}–{fo['last']:.1f} นับจาก t0 · ก่อน/ถึงวินาที 40: {fo['before40']} · หลังวินาที 40: {fo['after40']}",
          f"- ในหน้าต่างวัด error rate = {lv['failover'][0]['error_rate']*100:.2f}% (เกณฑ์ < 1%) → **ความจุ failover = {cap['failover']}** ตามเกณฑ์ (ไม่ผ่าน) แม้หลังวินาที 40 จะ{'ไม่มี error' if not fo['after40'] else 'ยังมี error'}"]
    fo = json.loads((S/'summary.json').read_text())['failover']
    L += ['', '## Failover ตามเกณฑ์ของโจทย์ (`failover` ใน `summary.json`)', '', '| ช่วงที่คำขอเริ่ม (วินาทีจาก t0) | error | สตรีมขาด |', '|---|---:|---:|']
    for w in ('0_30', '30_40', '40_90'): L.append(f"| {w.replace('_', '–')} | {fo['errors_' + w]} | {fo.get('stream_broken_' + w, '—')} |")
    L += ['', f"- ผล: {'ผ่าน' if fo['pass'] else 'ไม่ผ่าน'} (โจทย์ให้ error ในช่วง 40–90 เป็น 0)"]
    L += ['- สตรีมที่ขาดทั้งหมดจบพร้อมกันตอนปิด GPU1 · การแบ่งช่วงใช้เวลาเริ่มคำขอ และคำขอที่ยังไม่จบ ณ `stop_utc` นับในช่วง 30–40 · `stop_utc` ถูกบันทึกหลังสั่งปิดเล็กน้อย สตรีมที่ขาดก่อนเวลานั้นจึงตกในช่วง 0–30 ทั้งที่เกิดจากการปิดเครื่อง',
          '- เกณฑ์นี้ต่างจากค่าในตารางความจุ: ตารางความจุใช้ SLO error rate < 1% ทั้งหน้าต่าง จึงได้ 0']
    write(S/'SERVING.md', L)
    return cap


if __name__ == '__main__':
    print(model_card()['files']); print('cost', cost()); print('compare', compare()); print('serving', serving())
