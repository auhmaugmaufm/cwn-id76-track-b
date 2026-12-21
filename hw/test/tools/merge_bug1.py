#!/usr/bin/env python3
"""TC-BUG-1 needs a BUG_MODE=1 web instance. Take its spec result from evidence/bughunt/tc-results-bug-mode.json
and put it in test-results/tc-results.json (the normal-mode run skips it). Everything else is untouched."""
import json, re
from pathlib import Path
H = Path(__file__).resolve().parents[1]
fin = H/'test-results/tc-results.json'; bug = json.loads((H/'evidence/bughunt/tc-results-bug-mode.json').read_text(encoding='utf-8'))
data = json.loads(fin.read_text(encoding='utf-8'))
def find(suites):
    for s in suites:
        for sp in s.get('specs', []):
            if sp['title'].startswith('TC-BUG-1'): yield sp
        yield from find(s.get('suites', []))
new = next(find(bug['suites'])); old = next(find(data['suites']))
assert new['tests'][0]['status'] == 'expected', 'TC-BUG-1 must pass against the BUG_MODE=1 instance'
old.clear(); old.update(new); fin.write_text(json.dumps(data), encoding='utf-8'); print('merged TC-BUG-1')
