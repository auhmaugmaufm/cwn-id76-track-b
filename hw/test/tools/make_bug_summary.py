#!/usr/bin/env python3
"""Generate evidence/bughunt/summary-bug-mode.md from tc-results-bug-mode.json (no hand-typed numbers)."""
import json, re
from pathlib import Path
H = Path(__file__).resolve().parents[1]
d = json.loads((H/'evidence/bughunt/tc-results-bug-mode.json').read_text(encoding='utf-8'))
rows = []
def walk(s):
    for sp in s.get('specs', []):
        t = sp['tests'][0]; m = re.match(r'(TC-[A-Z0-9-]+)', sp['title'])
        rows.append((m.group(1) if m else sp['title'], t['status'], t['results'][-1]['errors'] if t['results'] else []))
    for c in s.get('suites', []): walk(c)
for s in d['suites']: walk(s)
fail = [r for r in rows if r[1] == 'unexpected']
esc = lambda x: re.sub(r'\x1b\[[0-9;]*m', '', x)
L = ['# BUG_MODE=1 · full TC suite (%d TC) · generated from tc-results-bug-mode.json' % len(rows), '', f'total {len(rows)} · failed {len(fail)}', '', '| TC | status | expected vs received |', '|---|---|---|']
for tc, st, errs in fail:
    msg = esc(errs[0].get('message', '')) if errs else ''
    exp = re.search(r'Expected[^:]*: (.+)', msg); rec = re.search(r'Received[^:]*: (.+)', msg)
    L.append(f"| {tc} | failed | Expected: {exp.group(1).strip() if exp else '?'} / Received: {rec.group(1).strip() if rec else '?'} |")
(H/'evidence/bughunt/summary-bug-mode.md').write_text('\n'.join(L)+'\n', encoding='utf-8')
