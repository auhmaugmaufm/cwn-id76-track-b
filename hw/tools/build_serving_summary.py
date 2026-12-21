#!/usr/bin/env python3
"""Build results/serving/loadgen_raw.jsonl (c1 + c2 + c3 + failover rows, failover rows relabelled config=failover) and
results/serving/summary.json (via app/ai/loadgen/summarize.py) from the raw per-config files pulled back from the rented machine.
The per-config originals (c1.jsonl c2.jsonl c3.jsonl failover_raw.jsonl) are not modified."""
import json, sys
from pathlib import Path
HW = Path(__file__).resolve().parents[1]; S = HW/'results/serving'
sys.path.insert(0, str(HW/'app/ai/loadgen'))
from summarize import summarize
out = []
for name in ('c1', 'c2', 'c3'):
    out += [json.loads(l) for l in (S/f'{name}.jsonl').read_text(encoding='utf-8').splitlines() if l.strip()]
for l in (S/'failover_raw.jsonl').read_text(encoding='utf-8').splitlines():
    if l.strip():
        r = json.loads(l); r['config'] = 'failover'; out.append(r)
(S/'loadgen_raw.jsonl').write_text(''.join(json.dumps(r, separators=(',', ':'))+'\n' for r in out), encoding='utf-8')
d = summarize(S/'loadgen_raw.jsonl', S/'summary.json')
print(len(out), 'rows', d['capacity'])
