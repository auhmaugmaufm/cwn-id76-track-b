#!/usr/bin/env python3
"""Rewrite result files into the schema the assignment asks for, computed from raw files only (no new measurement).
summary-original.json keeps the summary as produced before; summary.json = {slo, c1, c2, c3, failover, capacity} from loadgen_raw.
val_predictions.jsonl = baseline-val.jsonl + trained-val.jsonl, lines unchanged.
Track B also gets curves.png, nginx*.conf copied from app/ai/serve, and DATA-CARD.md split counts."""
import csv, gzip, json, math, shutil
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path
HW = Path(__file__).resolve().parents[1]; R = HW/'results'; S = R/'serving'; T = R/'train'
TRACK = json.loads((HW.parent/'submission.json').read_text(encoding='utf-8'))['track']


def rows(name):
    p = S/name
    with (p.open(encoding='utf-8') if p.exists() else gzip.open(str(p)+'.gz', 'rt', encoding='utf-8')) as f:
        return [json.loads(x) for x in f if x.strip()]


def pct(v, q):
    v = sorted(v); return v[math.ceil(q*len(v))-1] if v else None


def is_error(r):
    return r['status'] != 200 or bool(r['error']) or (TRACK == 'B' and (r['stream_broken'] or (r['completion_tokens'] or 0) < 2))


def level(rs):
    start = rs[0]['level_start']
    w = [r for r in rs if start+10 <= r['t_start'] < start+70]
    good = [r for r in w if not is_error(r)]; bad = len(w)-len(good); rate = 100*bad/len(w)
    d = {'n': rs[0]['n'], 'run': rs[0]['run'], 'requests': len(w), 'errors': bad, 'error_rate_pct': rate, 'throughput_rps': len(good)/60}
    if TRACK == 'A':
        d['p95_ms'] = pct([(r['t_end']-r['t_start'])*1000 for r in good], .95)
        d['pass'] = d['p95_ms'] <= 500 and rate < 1
    else:
        d['ttft_p95_ms'] = pct([(r['t_first']-r['t_start'])*1000 for r in good], .95)
        d['speed_p5_tps'] = pct([(r['completion_tokens']-1)/max(r['t_end']-r['t_first'], .001) for r in good], .05)
        d['tokens_per_s'] = sum(r['completion_tokens'] for r in good)/60
        d['pass'] = d['ttft_p95_ms'] <= 2000 and d['speed_p5_tps'] >= 15 and rate < 1
    return d


def summary():
    orig = S/'summary-original.json'
    if not orig.exists(): shutil.copyfile(S/'summary.json', orig)
    raw = rows('loadgen_raw.jsonl'); groups = defaultdict(list)
    for r in raw: groups[r['config'], r['n'], r['run']].append(r)
    out = {'slo': {'p95_ms': 500, 'error_rate_pct': 1} if TRACK == 'A' else {'ttft_p95_ms': 2000, 'speed_p5_tps': 15, 'error_rate_pct': 1}}
    for c in ('c1', 'c2', 'c3'):
        lv = [level(v) for k, v in sorted(groups.items()) if k[0] == c]
        out[c] = {'capacity': max((x['n'] for x in lv if x['pass']), default=0), 'levels': lv}
    tl = json.loads((S/'failover_timeline.json').read_text())
    ts = lambda s: datetime.fromisoformat(s.replace('Z', '+00:00')).timestamp()
    t0, stop = ts(tl['t0_utc']), ts(tl['stop_utc'])-ts(tl['t0_utc'])
    err, broken = Counter(), Counter()
    for r in raw:
        if r['config'] != 'failover': continue
        s = r['t_start']-t0
        w = '0_30' if s < 30 else '30_40' if s < 40 else '40_90'
        if w == '0_30' and (r['t_end'] is None or r['t_end']-t0 > stop): w = '30_40'  # ยังไม่จบตอน stop_utc
        err[w] += is_error(r); broken[w] += bool(r.get('stream_broken'))
    f = {'n_users': tl['n_users'], **{f'errors_{w}': err[w] for w in ('0_30', '30_40', '40_90')}, 'pass': err['40_90'] == 0}
    if TRACK == 'B': f.update({f'stream_broken_{w}': broken[w] for w in ('0_30', '30_40', '40_90')})
    out['failover'] = f
    old = json.loads(orig.read_text())
    out['capacity'] = {c: out[c]['capacity'] for c in ('c1', 'c2', 'c3')}
    assert all(old['capacity'][c] == out['capacity'][c] for c in out['capacity']), 'capacity changed'
    (S/'summary.json').write_text(json.dumps(out, indent=2)+'\n')
    return out['capacity'], f


def val_predictions():
    parts = [(R/f'quality/{m}-val.jsonl').read_text(encoding='utf-8') for m in ('baseline', 'trained')]
    text = ''.join(p if p.endswith('\n') else p+'\n' for p in parts)
    (T/'val_predictions.jsonl').write_text(text, encoding='utf-8')
    return Counter(json.loads(x)['model'] for x in text.splitlines())


def track_b():
    for n in ('nginx', 'nginx_c1', 'nginx_c2'): shutil.copyfile(HW/f'app/ai/serve/{n}.conf', S/f'{n}.conf')
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    tl = list(csv.DictReader((T/'train-log.csv').open())); vl = list(csv.DictReader((T/'val-log.csv').open()))
    fig, (a, b) = plt.subplots(1, 2, figsize=(11, 4))
    a.plot([int(r['step']) for r in tl], [float(r['train_loss']) for r in tl], lw=.6, label='train_loss')
    a.plot([int(r['step']) for r in vl], [float(r['val_loss']) for r in vl], 'o-', label='val_loss')
    a.set_yscale('log'); a.set_xlabel('step'); a.set_ylabel('loss (log)'); a.legend()
    b.plot([int(r['step']) for r in vl], [float(r['val_metric']) for r in vl], 'o-', color='tab:green')
    b.set_xlabel('step'); b.set_ylabel('val_metric (macro F1, <= 40 rows)'); b.set_ylim(0, 1.05)
    fig.tight_layout(); fig.savefig(T/'curves.png', dpi=90); plt.close(fig)
    oc = T/'train-config-original.json'
    if not oc.exists(): shutil.copyfile(T/'train-config.json', oc)
    cfg = json.loads(oc.read_text()); cfg['method'] = cfg['method'].lower(); cfg['gpus'] = 1  # เทรนด้วย CUDA_VISIBLE_DEVICES=0
    cfg['selected_checkpoint'] = f"adapter at final step {cfg['max_steps']} (no best-checkpoint selection)"
    (T/'train-config.json').write_text(json.dumps(cfg, indent=2)+'\n')
    orig = T/'DATA-CARD-original.md'
    if not orig.exists(): shutil.copyfile(T/'DATA-CARD.md', orig)
    cat = {int(r['id']): r['category'] for r in csv.DictReader((T/'training.csv').open(encoding='utf-8'))}
    split = json.loads((T/'split.json').read_text())
    n = {k: Counter(cat[int(x['id'])] for x in split[k]) for k in ('train', 'val')}
    L = ['', '## จำนวนต่อหมวดของชุดที่ใช้จริง', '',
         '> สร้างด้วย `tools/make_schema_files.py` จาก `split.json` และ `training.csv` หลังลบเครื่อง · ฉบับที่สร้างบนเครื่องเช่าอยู่ใน `DATA-CARD-original.md`', '',
         '| category | train | validation |', '|---|---:|---:|']
    L += [f"| {c} | {n['train'][c]} | {n['val'][c]} |" for c in sorted(n['train'])]
    L += [f"| **รวม** | **{sum(n['train'].values())}** | **{sum(n['val'].values())}** |"]
    h = {k: {x['sha256'] for x in split[k]} for k in ('train', 'val')}
    L += ['', f"ข้อความที่เหมือนกันทุกตัวอักษรระหว่าง train กับ validation: {len(h['train'] & h['val'])} ข้อความ (ชุดข้อมูลต้นทางมีข้อความซ้ำข้ามแถว · การแบ่งใช้เลขแถวตามโจทย์)"]
    (T/'DATA-CARD.md').write_text(orig.read_text(encoding='utf-8').rstrip('\n')+'\n'+'\n'.join(L)+'\n', encoding='utf-8')
    return sum(n['train'].values()), sum(n['val'].values())


if __name__ == '__main__':
    print(summary()); print(val_predictions())
    if TRACK == 'B': print(track_b())
