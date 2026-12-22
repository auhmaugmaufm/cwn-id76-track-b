#!/usr/bin/env python3
"""Self-check for track B (PLAN 8.3 + K2 K5 K7 K8 K9 K10 K15). Usage: python3 tools/selfcheck.py [--ev DIR] [--weights DIR]
Prints PASS/FAIL/INFO per check; exit 1 if any FAIL."""
import argparse, collections, csv, hashlib, json, sys, tempfile
from datetime import datetime
from pathlib import Path
HW = Path(__file__).resolve().parents[1]
ap = argparse.ArgumentParser(); ap.add_argument('--ev', default=str(HW.parents[1]/'ev-b/evidence/live')); ap.add_argument('--weights', default=str(HW.parents[1]/'scratch/weights-b/weights'))
a = ap.parse_args(); EV = Path(a.ev); R = HW/'results'; S = R/'serving'
TAG = json.loads((HW.parent/'submission.json').read_text(encoding='utf-8'))['tag']
SEED = 1313586036
out = []
def chk(name, ok, detail=''): out.append((name, 'PASS' if ok else 'FAIL', detail))
def info(name, detail): out.append((name, 'INFO', detail))
def jl(p): return [json.loads(x) for x in p.read_text(encoding='utf-8').splitlines() if x.strip()]
# predictions / K9
man = [r['id'] for r in csv.DictReader((R/'quality/manifest.csv').open(encoding='utf-8'))]
val = [r['id'] for r in csv.DictReader((R/'quality/val_manifest.csv').open(encoding='utf-8'))]
def recompute(x):
    try:
        v = json.loads(x['raw']['text'])
        return {'category': str(v['category']).strip().upper(), 'intent': str(v['intent']).strip().lower(), 'reply': v['reply']}
    except (ValueError, TypeError, KeyError): return None
preds = []
for f, ids_expected in (('predictions', man), ('baseline_predictions', man), ('trained-val', val), ('baseline-val', val)):
    p = jl(R/f'quality/{f}.jsonl'); preds += p; ids = [str(x['id']) for x in p]
    chk(f'{f}: บรรทัด = manifest ไม่ซ้ำ', len(ids) == len(set(ids)) == len(ids_expected) and set(ids) == set(ids_expected), f'{len(ids)} vs {len(ids_expected)}')
    bad = sum((x.get('answer') != recompute(x)) or (x.get('answer') is None and not x.get('error')) for x in p)
    chk(f'K9 {f}: answer ตรงกับ JSON ใน raw.text (null ต้องมี error)', bad == 0, f'ไม่ตรง {bad}')
# load data
runs = {k: jl(S/f'{k}.jsonl') for k in ('c1', 'c2', 'c3', 'failover_raw')}
lg = jl(S/'loadgen_raw.jsonl')
chk('loadgen_raw = c1+c2+c3+failover_raw', len(lg) == sum(map(len, runs.values())), f'{len(lg)}')
ng, dup, short = {}, 0, 0
for line in (S/'nginx_access.log').read_text(encoding='utf-8').splitlines():
    f = line.split('|')
    if len(f) != 9: short += 1; continue
    dup += f[0] in ng; ng[f[0]] = f
info('nginx_access.log', f'{len(ng)} request_id · บรรทัดซ้ำ {dup} · บรรทัดผิดรูป {short}')
# K7
miss = [r for r in lg if r['request_id'] not in ng]; miss_pr = [r for r in preds if r['request_id'] not in ng]
chk('K7 request_id ของ loadgen พบใน nginx ทุกตัว', not miss, f'ขาด {len(miss)} จาก {len(lg)}')
chk('K7 request_id ของ predictions พบใน nginx ทุกตัว', not miss_pr, f'ขาด {len(miss_pr)} จาก {len(preds)}')
extra = set(ng) - {r['request_id'] for r in lg + preds}
paths = collections.Counter(ng[k][7] for k in extra)
info('K7 request_id ใน nginx ที่ไม่อยู่ในผล (1:1)', f'{len(extra)} รายการ {dict(paths)}')
late = [r for r in lg if r['request_id'] in ng and isinstance(r.get('t_end'), (int, float)) and abs(r['t_end'] - float(ng[r['request_id']][1])) > 2]
chk('K7 |t_end − $msec| ≤ 2 วิ (loadgen)', not late, f'เกิน {len(late)}')
# K8
PORT = {'127.0.0.1:8001', '127.0.0.1:8002'}
badp = [r for r in lg + preds if r.get('x_upstream') and any(u not in PORT for u in r['x_upstream'].split(', '))]
chk('K8 x_upstream เป็น 127.0.0.1:8001/8002 เท่านั้น', not badp, f'ผิด {len(badp)}')
g = collections.Counter(r['x_upstream'].split(', ')[-1] for r in runs['c3'] if r.get('x_upstream'))
sh = {k: round(100*v/sum(g.values()), 1) for k, v in g.items()}
chk('K8 c3: แต่ละ GPU ≥ 20%', set(sh) == PORT and min(sh.values()) >= 20, str(sh))
# K10
sys.path.insert(0, str(HW/'app/ai/loadgen')); from summarize import summarize
sm = json.loads((S/'summary-original.json').read_text())
with tempfile.TemporaryDirectory() as d: re_ = summarize(S/'loadgen_raw.jsonl', Path(d)/'s.json')
key = lambda l: (l['config'], l['n'], l['run'])
old = {key(l): l for l in sm['levels']}; new = {key(l): l for l in re_['levels']}
bad = [k for k in new if k not in old or any(abs((new[k][m] or 0) - (old[k][m] or 0)) > .01*abs(new[k][m] or 0) for m in ('requests', 'errors', 'p95_ttft_ms', 'p5_speed_tps', 'tokens_per_s', 'throughput_rps', 'error_rate'))]
chk('K10 summary-original.json คำนวณซ้ำจากดิบ ≤ 1%', not bad and len(new) == len(old), f'{len(new)} ขั้น · ไม่ตรง {bad}')
chk('K10 ความจุตรงพอดี', re_['capacity'] == sm['capacity'], str(re_['capacity']))
new_ = json.loads((S/'summary.json').read_text()); LV = [(c, l) for c in ('c1', 'c2', 'c3') for l in new_[c]['levels']]
ol = {(l['config'], l['n'], l['run']): l for l in sm['levels']}
MAP = (('requests', 'requests', 1), ('ttft_p95_ms', 'p95_ttft_ms', 1), ('speed_p5_tps', 'p5_speed_tps', 1), ('tokens_per_s', 'tokens_per_s', 1), ('throughput_rps', 'throughput_rps', 1), ('error_rate_pct', 'error_rate', 100))
nb = [(c, l['n']) for c, l in LV if any(abs(l[n]-ol[c, l['n'], l['run']][o]*k) > .01*abs(ol[c, l['n'], l['run']][o]*k) for n, o, k in MAP) or l['pass'] != ol[c, l['n'], l['run']]['pass']]
chk('summary.json (schema โจทย์) ตรงกับ summary-original ≤ 1%', not nb and len(LV) == sum(l['config'] != 'failover' for l in sm['levels']) and all(new_[c]['capacity'] == sm['capacity'][c] for c in ('c1', 'c2', 'c3')), f'{len(LV)} ขั้น · ไม่ตรง {nb}')
fo = new_['failover']; chk('failover: error ช่วง 40–90 = 0', fo['pass'] and fo['errors_40_90'] == 0, str(fo))
vp = jl(R/'train/val_predictions.jsonl'); src_ = jl(R/'quality/baseline-val.jsonl') + jl(R/'quality/trained-val.jsonl')
chk('val_predictions.jsonl = baseline-val + trained-val และมี truth', vp == src_ and all(x.get('truth') for x in vp), f'{len(vp)}')
# K2
tl = [r for n in ('train-log', 'val-log') for r in csv.DictReader((R/f'train/{n}.csv').open())]
badtag = sum(r['tag'] != TAG for r in tl) + sum(r.get('tag') != TAG for r in lg + preds + [r for v in runs.values() for r in v]) + sum(f[8] != TAG for f in ng.values())
chk('K2 tag ถูกทุกบรรทัด (train/val log · loadgen · predictions · nginx)', badtag == 0 and short == 0, f'ผิด {badtag}')
cfg = json.loads((R/'train/train-config.json').read_text())
chk(f'K2 seed = {SEED}', cfg['seed'] == SEED, str(cfg['seed']))
# K5
t = lambda s: datetime.fromisoformat(s.replace('Z', '+00:00'))
tr = [t(r['ts_utc']) for r in csv.DictReader((R/'train/train-log.csv').open())]
dmin = (max(tr)-min(tr)).total_seconds()/60
chk('K5 train-log ช่วงเทรน ≤ 60 นาที', dmin <= 60, f'{dmin:.1f} นาที')
mc = json.loads((R/'train/model-card.json').read_text())
hb = (EV/'heartbeat.jsonl').read_text()
for f in mc['files']:
    chk(f'K5 sha {f["name"]} อยู่ใน heartbeat', f['sha256'] in hb, f['sha256'][:12])
    p = Path(a.weights)/Path(f['name']).name
    chk(f'sha256 ไฟล์ {p.name} = model-card', p.exists() and hashlib.sha256(p.read_bytes()).hexdigest() == f['sha256'])
# K15 (info)
hbj = [json.loads(x) for x in hb.splitlines() if x.strip()]
for ph in ('train', 'eval'):
    ts = [t(h['ts_utc']) for h in hbj if h['phase'] == ph]
    fr = len(list((EV/'timelapse/frames').glob(f'{ph}_*.jpg')))
    info(f'K15 {ph}', f'ช่วง {(max(ts)-min(ts)).total_seconds():.0f} วิ ตาม heartbeat · เฟรม {fr} (ชื่อไฟล์ไม่มีเวลา ตรวจความห่าง 20 วิจากไฟล์ไม่ได้)')
# evidence-live
need = ['heartbeat.jsonl', 'timelapse/train.mp4', 'timelapse/eval.mp4', 'vast_instance_start.json', 'vast_instance_end.json', 'instances_empty.txt', 'vast_billing.csv', 'vast_backcheck.mp4']
m = [n for n in need if not (EV/n).exists()]
chk('evidence-live ครบ', not m, f'ขาด {m}')
envs = [p.name for p in list(EV.glob('vast_instance_*.json')) + list((R/'cost-src').glob('vast_instance_*.json')) if json.loads(p.read_text()).get('extra_env')]
chk('JSON เครื่องไม่มี extra_env', not envs, str(envs))
# sizes (PLAN 8.3)
big, tot = [], 0
for p in HW.parent.rglob('*'):
    if not p.is_file() or '.git' in p.parts or 'node_modules' in p.parts: continue
    s = p.stat().st_size; ext = p.suffix.lower()
    ev = any(p.is_relative_to(HW/d) for d in ('evidence', 'results', 'test/evidence'))
    if ev: tot += s
    lim = 10e6 if ext == '.mp4' else 3e6 if ext == '.gif' else 150e3 if ev and ext in ('.jpg', '.jpeg', '.png') else 25e6
    if s > lim: big.append(f'{p.relative_to(HW.parent)} {s/1e6:.2f}MB')
chk('เพดานขนาด: ภาพหลักฐาน ≤ 150KB · mp4 ≤ 10MB · GIF ≤ 3MB · ไฟล์ ≤ 25MB', not big, f'{len(big)} ไฟล์ ' + '; '.join(big[:8]))
chk('evidence+results รวม ≤ 200 MB', tot <= 200e6, f'{tot/1e6:.1f} MB')
info('submission.hw_final_commit', json.loads((HW.parent/'submission.json').read_text(encoding='utf-8'))['hw_final_commit'] or '(ว่าง)')
for n, s, d in out: print(f'{s:5} {n}  {d}')
fails = [n for n, s, _ in out if s == 'FAIL']; print(f'\n{len(out)-len(fails)} ok/info · {len(fails)} FAIL'); sys.exit(1 if fails else 0)
