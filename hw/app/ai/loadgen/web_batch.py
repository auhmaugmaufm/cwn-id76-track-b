"""Submit text lines to the real SupportTriage web app (login + POST /api/submit) and wait for final statuses."""
import http.cookiejar
import json
import re
import time
import urllib.request


class WebBatch:
    def __init__(self, base_url, password, opener=None, sleep=time.sleep):
        self.base_url = base_url.rstrip("/")
        self.password = password
        self.opener = opener or urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar(policy=http.cookiejar.DefaultCookiePolicy(secure_protocols=("https", "http")))))
        self.sleep = sleep

    def request(self, path, data=None, headers=None, method=None):
        req = urllib.request.Request(self.base_url + path, data=data, headers=headers or {}, method=method)
        with self.opener.open(req, timeout=65) as response:
            return response.status, response.read(), response.headers

    def login(self, username="staff1"):
        status, _, _ = self.request("/api/auth/login", json.dumps({"username": username, "password": self.password}).encode(), {"Content-Type": "application/json"}, "POST")
        if status != 200:
            raise RuntimeError(f"login failed: HTTP {status}")

    def submit(self, lines, urgent=False):
        status, body, _ = self.request("/api/submit", json.dumps({"lines": list(lines), "urgent": urgent}).encode(), {"Content-Type": "application/json"}, "POST")
        if status != 201:
            raise RuntimeError(f"submit failed: HTTP {status}: {body.decode(errors='replace')}")
        return json.loads(body)

    def statuses(self):
        _, body, _ = self.request("/results")
        return re.findall(r'data-status="([A-Z]+)"', body.decode("utf-8", errors="replace"))

    def wait_final(self, count, timeout=300, interval=2):
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            done = [s for s in self.statuses() if s not in ("QUEUED", "PROCESSING")]
            if len(done) >= count:
                return done
            self.sleep(interval)
        raise TimeoutError(f"only {len(done)} of {count} items finished")
