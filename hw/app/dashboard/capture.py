"""Capture privacy-scrubbed dashboard frames on an absolute interval."""
import argparse
import asyncio
import os
import re
import subprocess
import time
from pathlib import Path

DEFAULT_URL = os.getenv("DASHBOARD_URL", "http://127.0.0.1:8000")
DEFAULT_OUT_DIR = Path(os.getenv("CAPTURE_DIR", "results/dashboard"))
DEFAULT_REMOTE_DIR = "~/evidence/evidence/live/timelapse/frames"


def build_parser():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--prefix", choices=("train", "eval", "serve"), default="serve")
    parser.add_argument("--url", default=DEFAULT_URL)
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR)
    parser.add_argument("--remote", help="scp destination user@host")
    parser.add_argument("--port", type=int)
    parser.add_argument("--identity", type=Path)
    parser.add_argument("--remote-dir", default=DEFAULT_REMOTE_DIR)
    parser.add_argument("--interval", type=float, default=20)
    parser.add_argument("--duration", type=float, help="capture duration in seconds")
    args = parser.parse_args()
    if args.interval <= 0:
        parser.error("--interval must be greater than zero")
    if args.duration is not None and args.duration < 0:
        parser.error("--duration must not be negative")
    if args.port is not None and not 1 <= args.port <= 65535:
        parser.error("--port must be between 1 and 65535")
    return args


def scheduled_time(start: float, index: int, interval: float) -> float:
    """Monotonic deadline for zero-based frame index."""
    return start + index * interval


def next_frame_number(out_dir: Path, prefix: str) -> int:
    pattern = re.compile(rf"^{re.escape(prefix)}_(\d+)\.jpg$", re.IGNORECASE)
    numbers = [int(m.group(1)) for p in out_dir.iterdir() if (m := pattern.match(p.name))]
    return max(numbers, default=0) + 1


def upload(path: Path, args) -> None:
    if not args.remote:
        return
    cmd = ["scp"]
    if args.port:
        cmd += ["-P", str(args.port)]
    if args.identity:
        cmd += ["-i", str(args.identity)]
    cmd += [str(path), f"{args.remote}:{args.remote_dir.rstrip('/')}/"]
    # Retry immediately: uploads run in a worker thread and never block capture.
    for attempt in range(3):
        try:
            subprocess.run(cmd, check=True, timeout=20)
            return
        except Exception:
            if attempt == 2:
                return


async def scrub_and_capture(page, dest: Path):
    await page.add_style_tag(content="""
      [data-sensitive='true'], .sensitive, .blur-sensitive { filter: blur(8px) !important; }
    """)
    await page.evaluate("""() => {
      const re = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}|(?:\\$|฿)\\s?[\\d,.]+|(?:api[_ -]?key|token)\\s*[:=]\\s*\\S+/ig;
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const found = new Set();
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (re.test(node.nodeValue)) {
          const el = node.parentElement;
          if (el) found.add(el);
          node.nodeValue = node.nodeValue.replace(re, '[hidden]');
          re.lastIndex = 0;
        }
      }
      for (const el of found) el.style.filter = 'blur(8px)';
    }""")
    for quality in (70, 60, 50, 40, 30, 20, 10):
        await page.screenshot(path=str(dest), type="jpeg", quality=quality, full_page=False)
        if dest.stat().st_size <= 150_000:
            break


async def run(args):
    from playwright.async_api import async_playwright
    args.out_dir.mkdir(parents=True, exist_ok=True)
    number = next_frame_number(args.out_dir, args.prefix)
    started = time.monotonic()
    uploads = set()
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        page = await browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
        index = 0
        try:
            while args.duration is None or time.monotonic() - started < args.duration:
                deadline = scheduled_time(started, index, args.interval)
                await asyncio.sleep(max(0, deadline - time.monotonic()))
                if args.duration is not None and time.monotonic() - started >= args.duration:
                    break
                try:
                    # the dashboard polls its agent forever, so "networkidle" never fires; wait for DOM then let the fetches render
                    await page.goto(args.url, wait_until="domcontentloaded", timeout=15000)
                    await page.wait_for_timeout(2000)
                    dest = args.out_dir / f"{args.prefix}_{number:04d}.jpg"
                    await scrub_and_capture(page, dest)
                    if dest.stat().st_size <= 150_000 and args.remote:
                        task = asyncio.create_task(asyncio.to_thread(upload, dest, args))
                        uploads.add(task)
                        task.add_done_callback(uploads.discard)
                    number += 1
                except Exception as exc:
                    print(f"capture failed: {exc}", flush=True)
                index += 1
        finally:
            await browser.close()
            if uploads:
                await asyncio.gather(*uploads, return_exceptions=True)


def main():
    asyncio.run(run(build_parser()))


if __name__ == "__main__":
    main()
