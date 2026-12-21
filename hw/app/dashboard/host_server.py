"""Serve the local dashboard and latest Vast screenshot."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class DashboardHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, dashboard_dir: Path, vast_dir: Path, **kwargs):
        self.dashboard_dir = dashboard_dir
        self.vast_dir = vast_dir
        super().__init__(*args, directory=str(dashboard_dir), **kwargs)

    def do_GET(self):
        if self.path.split("?", 1)[0] == "/vast.jpg":
            image = self.vast_dir / "vast.jpg"
            if not image.is_file():
                self.send_error(404, "No Vast screenshot available")
                return
            self.send_response(200)
            self.send_header("Content-Type", "image/jpeg")
            self.send_header("Content-Length", str(image.stat().st_size))
            self.end_headers()
            with image.open("rb") as stream:
                while chunk := stream.read(65536):
                    self.wfile.write(chunk)
            return
        if self.path == "/" or self.path.startswith("/?"):
            self.path = "/index.html"
        super().do_GET()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--vast-dir", type=Path, default=Path.home() / "vast-shots-a")
    parser.add_argument("--port", type=int, default=9001)
    args = parser.parse_args()
    directory = Path(__file__).resolve().parent
    handler = partial(DashboardHandler, dashboard_dir=directory, vast_dir=args.vast_dir.expanduser())
    server = ThreadingHTTPServer(("127.0.0.1", args.port), handler)
    print(f"Dashboard available at http://127.0.0.1:{args.port}/", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
