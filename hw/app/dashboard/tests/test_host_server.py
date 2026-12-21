import importlib.util
import threading
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.request import urlopen

MODULE = Path(__file__).parents[1] / "host_server.py"
spec = importlib.util.spec_from_file_location("dashboard_host", MODULE)
host = importlib.util.module_from_spec(spec)
spec.loader.exec_module(host)


def test_host_serves_dashboard_and_image(tmp_path):
    dashboard = Path(__file__).parents[1]
    vast = tmp_path / "vast"
    vast.mkdir()
    (vast / "vast.jpg").write_bytes(b"jpeg-fixture")
    handler = partial(host.DashboardHandler, dashboard_dir=dashboard, vast_dir=vast)
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        root = urlopen(f"http://127.0.0.1:{server.server_port}/")
        assert root.status == 200 and b"Live Training" in root.read()
        image = urlopen(f"http://127.0.0.1:{server.server_port}/vast.jpg")
        assert image.status == 200 and image.headers["Content-Type"] == "image/jpeg"
        assert image.read() == b"jpeg-fixture"
    finally:
        server.shutdown()
        thread.join()
        server.server_close()
