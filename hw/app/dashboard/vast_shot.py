"""Periodically capture a privacy-blurred Vast Instances screenshot."""
import argparse
import os
import tempfile
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

BLUR_CSS = """
[class*='email' i], [id*='email' i], [class*='credit' i], [id*='credit' i],
[class*='balance' i], [id*='balance' i], [class*='api-key' i], [id*='api-key' i],
[class*='apikey' i], [id*='apikey' i], [data-testid*='key' i] { filter: blur(12px) !important; }
"""


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--state", type=Path, default=Path.home() / "cwn-secrets" / "vast_state.json")
    parser.add_argument("--vast-dir", type=Path, default=Path.home() / "vast-shots-a")
    parser.add_argument("--interval", type=float, default=60)
    args = parser.parse_args()
    out_dir = args.vast_dir.expanduser()
    out_dir.mkdir(parents=True, exist_ok=True)
    state = args.state.expanduser()
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(storage_state=str(state), viewport={"width": 1280, "height": 720}, device_scale_factor=1)
        page = context.new_page()
        try:
            while True:
                try:
                    try:
                        page.goto("https://cloud.vast.ai/instances/", wait_until="networkidle", timeout=60000)
                    except Exception:  # long-polling pages may never go idle; fall back to what has rendered
                        pass
                    if any(x in page.url.lower() for x in ("login", "signin", "sign-in")):
                        print("Vast capture skipped: not logged in", flush=True)
                        time.sleep(max(1, args.interval))
                        continue
                    page.add_style_tag(content=BLUR_CSS)
                    # blur every leaf element whose text is an email address or a dollar amount
                    page.evaluate("""() => {
                      const re = /[\\w.+-]+@[\\w-]+\\.[\\w.]+|\\$\\s?\\d[\\d,]*(\\.\\d+)?/;
                      for (const el of document.querySelectorAll('body *')) {
                        if (el.children.length === 0 && re.test(el.textContent || '')) el.style.filter = 'blur(10px)';
                      }
                    }""")
                    page.wait_for_timeout(1500)
                    image = page.screenshot(type="jpeg", quality=70, full_page=False)
                    if len(image) > 150 * 1024:
                        image = page.screenshot(type="jpeg", quality=45, full_page=False)
                    while len(image) > 150 * 1024:
                        image = page.screenshot(type="jpeg", quality=25, full_page=False)
                    fd, temporary = tempfile.mkstemp(prefix=".vast-", suffix=".jpg", dir=out_dir)
                    try:
                        with os.fdopen(fd, "wb") as stream:
                            stream.write(image)
                            stream.flush()
                            os.fsync(stream.fileno())
                        os.replace(temporary, out_dir / "vast.jpg")
                    finally:
                        if os.path.exists(temporary):
                            os.unlink(temporary)
                except Exception as exc:
                    print(f"Vast capture failed: {type(exc).__name__}", flush=True)
                time.sleep(max(1, args.interval))
        finally:
            context.close()
            browser.close()


if __name__ == "__main__":
    main()
