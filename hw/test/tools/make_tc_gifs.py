#!/usr/bin/env python3
"""Convert each Playwright TC video in the JSON report into a compact GIF."""
import json
import re
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
RESULTS = HERE / 'test-results' / 'tc-results.json'
OUT = HERE.parent / 'evidence' / 'gif'  # hw/evidence/gif/TC-*.gif


def walk(suites):
    for suite in suites:
        yield from walk(suite.get('suites', []))
        yield from suite.get('specs', [])


def main():
    data = json.loads(RESULTS.read_text())
    OUT.mkdir(parents=True, exist_ok=True)
    for spec in walk(data.get('suites', [])):
        match = re.match(r'^(TC-[A-Z0-9-]+)\b', spec.get('title', ''))
        if not match:
            continue
        tc = match.group(1)
        results = spec.get('tests', [])
        attachments = [a for t in results for result in t.get('results', []) for a in result.get('attachments', [])]
        video = next((Path(a['path']) for a in attachments if a.get('name') == 'video' and a.get('path') and Path(a['path']).exists()), None)
        if video is None:
            print(f'{tc}: no video attachment')
            continue
        target = OUT / f'{tc}.gif'
        # Use a capped input duration, then palette generation for small readable GIFs.
        made = False
        for fps, colors, width in ((10, 128, 960), (8, 96, 960), (6, 64, 960), (4, 48, 960), (4, 32, 720), (3, 32, 640), (2, 24, 640)):
            filt = f'fps={fps},scale={width}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors={colors}[p];[b][p]paletteuse'
            subprocess.run(['ffmpeg', '-y', '-v', 'error', '-t', '20', '-i', str(video), '-vf', filt, '-loop', '0', str(target)], check=True)
            if target.stat().st_size <= 3 * 1024 * 1024:
                made = True
                break
        if not made:
            target.unlink(missing_ok=True)
            raise RuntimeError(f'{tc}: GIF exceeds 3 MB after reducing fps/colors')
        print(f'{tc}: {target.relative_to(HERE.parent)} ({target.stat().st_size} bytes)')


if __name__ == '__main__':
    main()
