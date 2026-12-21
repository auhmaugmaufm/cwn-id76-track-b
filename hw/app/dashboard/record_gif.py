"""Record a dashboard page with Playwright and convert the video to a GIF."""
import argparse
import asyncio
import subprocess
import tempfile
from pathlib import Path


def build_parser():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", required=True)
    parser.add_argument("--seconds", type=float, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--width", type=int, default=960)
    parser.add_argument("--state", type=Path)
    parser.add_argument("--reload", type=float, default=0, help="reload the page every N seconds (for server-rendered pages that do not poll)")
    args = parser.parse_args()
    if args.seconds <= 0 or args.width <= 0:
        parser.error("--seconds and --width must be greater than zero")
    if args.out.suffix.lower() != ".gif":
        parser.error("--out must have a .gif extension")
    return args


async def record(args, video_path: Path):
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context_args = {"record_video_dir": str(video_path), "record_video_size": {"width": args.width, "height": 720}, "viewport": {"width": args.width, "height": 720}}
        if args.state:
            context_args["storage_state"] = str(args.state)
        context = await browser.new_context(**context_args)
        page = await context.new_page()
        await page.goto(args.url, wait_until="domcontentloaded")  # the pages poll forever, "networkidle" would never fire
        if args.reload > 0:
            end = asyncio.get_event_loop().time() + args.seconds
            while asyncio.get_event_loop().time() < end:
                await asyncio.sleep(min(args.reload, max(0.1, end - asyncio.get_event_loop().time())))
                await page.reload(wait_until="domcontentloaded")
        else:
            await asyncio.sleep(args.seconds)
        await context.close()
        await browser.close()


def convert(source: Path, output: Path, width: int, seconds: float):
    output.parent.mkdir(parents=True, exist_ok=True)
    for fps, colors in ((10, 64), (8, 48), (6, 32), (5, 24), (4, 16)):
        graph = f"fps={fps},scale={width}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors={colors}[p];[b][p]paletteuse"
        subprocess.run(["ffmpeg", "-y", "-i", str(source), "-t", str(seconds), "-vf", graph, str(output)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if output.stat().st_size <= 3_000_000:
            return
    output.unlink(missing_ok=True)
    raise RuntimeError("GIF remains larger than 3 MB after reducing frame rate and palette")


async def run(args):
    args.out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="dashboard-gif-") as tmp:
        tmp_path = Path(tmp)
        await record(args, tmp_path)
        videos = list(tmp_path.glob("*.webm"))
        if not videos:
            raise RuntimeError("Playwright did not produce a video")
        convert(videos[0], args.out, args.width, args.seconds)


def main():
    asyncio.run(run(build_parser()))


if __name__ == "__main__":
    main()
