#!/usr/bin/env python3
"""Build TEST-REPORT.md from the approved plan and Playwright JSON results."""
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
PLAN = HERE / 'TEST-PLAN.md'
RESULTS = HERE / 'test-results' / 'tc-results.json'
CLASSIFICATION = HERE / 'failure-classification.json'
REPORT = HERE / 'TEST-REPORT.md'


def specs(suites):
    for suite in suites:
        yield from specs(suite.get('suites', []))
        yield from suite.get('specs', [])


def main():
    section = PLAN.read_text(encoding='utf-8').split('## 3. รายการ Test Case', 1)[1].split('## 4. Traceability', 1)[0]
    cases = [(m.group(1), m.group(2).strip()) for m in re.finditer(r'^\| (TC-[A-Z0-9-]+) \| ([^|]+) \|', section, re.M)]
    data = json.loads(RESULTS.read_text(encoding='utf-8')) if RESULTS.exists() else {'suites': []}
    observed = {}
    for spec in specs(data.get('suites', [])):
        match = re.match(r'^(TC-[A-Z0-9-]+)\b', spec.get('title', ''))
        results = [r for t in spec.get('tests', []) for r in t.get('results', [])]
        if match and results:
            observed[match.group(1)] = results[-1]
    try:
        classification = json.loads(CLASSIFICATION.read_text(encoding='utf-8'))
    except (OSError, json.JSONDecodeError):
        classification = {}
    if not isinstance(classification, dict):
        classification = {}
    passed = failed = skipped = 0
    rows = []
    for tc, title in cases:
        result = observed.get(tc)
        status = result.get('status', 'no result') if result else 'no result'
        duration = result.get('duration') if result else None
        if status == 'passed': label = 'ผ่าน'; passed += 1
        elif status in ('failed', 'timedOut', 'interrupted'): label = 'ไม่ผ่าน'; failed += 1
        elif status == 'skipped': label = 'ข้าม'; skipped += 1
        else: label = 'ยังไม่มีผล'
        item = classification.get(tc)
        reason = '—'
        if label == 'ไม่ผ่าน':
            if isinstance(item, dict) and item.get('TC') in ('web', 'plan', 'script'):
                reason = f"{item['TC']} · {item.get('note', '')}".rstrip(' ·')
            elif isinstance(item, dict) and item.get('category') in ('web', 'plan', 'script'):
                reason = f"{item['category']} · {item.get('note', '')}".rstrip(' ·')
            elif isinstance(item, dict) and item.get('type') in ('web', 'plan', 'script'):
                reason = f"{item['type']} · {item.get('note', '')}".rstrip(' ·')
            elif isinstance(item, str) and item.split(':', 1)[0] in ('web', 'plan', 'script'):
                reason = item
            else: reason = 'ยังไม่จัดสาเหตุ'
        elapsed = f'{duration / 1000:.2f}s' if isinstance(duration, (int, float)) else '—'
        gif_path = HERE.parent / 'evidence' / 'gif' / f'{tc}.gif'
        gif = f'../evidence/gif/{tc}.gif' if gif_path.exists() else '—'
        rows.append(f'| {tc} | {title} | {label} | {elapsed} | {gif} | {reason} |')
    # Totals only count results present in the Playwright JSON report.
    summary = [r.get('status', 'unknown') for r in observed.values()]
    text = ['# Test Report · SupportTriage', '', '| รหัส | ชื่อ | ผล | ระยะเวลา | GIF | สาเหตุ |', '|---|---|---|---:|---|---|', *rows, '', '## สรุป', '',
            f'- ผลใน JSON: {len(summary)}', f'- ผ่าน: {passed}', f'- ไม่ผ่าน: {failed}', f'- ข้าม: {skipped}', '']
    REPORT.write_text('\n'.join(text), encoding='utf-8')
    print(f'เขียน {REPORT} · ผลใน JSON {len(summary)} · ผ่าน {passed} · ไม่ผ่าน {failed} · ข้าม {skipped}')


if __name__ == '__main__':
    main()
