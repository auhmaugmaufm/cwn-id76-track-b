"""Read reviewer-visible result rows and render a Markdown evidence table."""
import argparse
import html.parser
import os
from pathlib import Path
from urllib.parse import quote

from web_batch import WebBatch


class ResultRows(html.parser.HTMLParser):
    def __init__(self):
        super().__init__()
        self.rows = []

    def handle_starttag(self, tag, attrs):
        if tag.lower() == "tr":
            row = dict(attrs)
            if row.get("data-testid") == "result-row":
                self.rows.append({key[5:].replace("-", "_"): value for key, value in row.items() if key.startswith("data-")})


def report(base_url, password):
    client = WebBatch(base_url, password)
    client.login("reviewer1")
    _, body, _ = client.request("/results")
    parser = ResultRows()
    parser.feed(body.decode("utf-8", errors="replace"))
    if parser.rows and any(not all(key in row for key in ("item", "request_id", "upstream", "attempts", "status")) for row in parser.rows):
        raise RuntimeError("CONFLICT: results page does not expose required report fields")
    if any(not row.get("request_id") or not row.get("upstream") for row in parser.rows):
        raise RuntimeError("CONFLICT: results page has rows without request_id or x_upstream; refusing to guess")
    lines = ["| item | request_id | x_upstream | attempts | status |", "|---|---|---|---:|---|"]
    for row in parser.rows:
        item = row["item"].replace("|", "\\|")
        lines.append(f"| {item} | {row['request_id']} | {row['upstream']} | {row['attempts']} | {row['status']} |")
    return "\n".join(lines) + "\n"


def main(argv=None):
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", default="http://127.0.0.1:3430")
    parser.add_argument("--out", type=Path, default=Path("results/deploy/E2E.md"))
    args = parser.parse_args(argv)
    password = os.environ.get("WEB_PASSWORD")
    if not password:
        parser.error("WEB_PASSWORD environment variable is required")
    content = report(args.base_url, password)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(content, encoding="utf-8")


if __name__ == "__main__":
    main()
