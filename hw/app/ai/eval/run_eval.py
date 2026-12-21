"""Evaluate one request per manifest row through the configured NGINX endpoint."""
import argparse, csv, hashlib, json, os, re
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
import requests
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "train"))
from prompt import SYSTEM_PROMPT

NONCE = "g4jy8geud7qr"
TAG = "hw-76b-g4jy8g"
URL = "http://127.0.0.1:8080/v1/chat/completions"


def utcnow(): return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
def ordered(rows): return sorted(rows, key=lambda r: hashlib.sha256(f"{NONCE}:{r['id']}".encode()).hexdigest())
def find_text(root, row):
    for name in (str(row["id"]), f"{row['id']}.txt"):
        p = root / name
        if p.is_file(): return p.read_text(encoding="utf-8").strip()
    if row.get("text"): return row["text"].strip()
    raise FileNotFoundError(f"no text for id {row['id']}")
def category_logprobs(content, items):
    match = re.search(r'"category"\s*:\s*"([^"]+)"', content)
    if not match: return []
    wanted = match.group(1)
    all_tokens = [(x.get("token", ""), x.get("logprob")) for x in items if isinstance(x, dict)]
    # API tokens can include punctuation/whitespace; retain the category value's overlap only.
    out, assembled = [], ""
    for token, lp in all_tokens:
        old = len(assembled); assembled += token
        lo, hi = match.span(1)
        if lp is not None and max(old, lo) < min(len(assembled), hi): out.append({"token": token, "logprob": lp})
    return out

def predict(row, texts, model, tag, token, url):
    sent = utcnow()
    out = {"tag": tag, "id": row["id"], "model": model, "request_id": None, "x_upstream": None, "t_send": sent, "t_recv": None, "status": 0, "raw": None, "answer": None, "error": None}
    try:
        res = requests.post(url, headers={"Authorization": f"Bearer {token}"}, json={"model": model, "messages": [{"role":"system","content":SYSTEM_PROMPT},{"role":"user","content":texts}], "temperature":0,"max_tokens":256,"logprobs":True,"top_logprobs":1,"stream":False}, timeout=60)
        out.update(status=res.status_code, request_id=res.headers.get("X-Request-Id"), x_upstream=res.headers.get("X-Upstream"), t_recv=utcnow())
        if res.status_code != 200: out["error"] = f"http_{res.status_code}"; return out
        data = res.json(); choice = data["choices"][0]; content = choice["message"]["content"]
        lp_items = choice.get("logprobs", {}).get("content", [])
        usage = data.get("usage", {})
        out["raw"] = {"text":content,"logprobs":category_logprobs(content, lp_items),"completion_tokens":usage.get("completion_tokens", 0)}
        try:
            answer = json.loads(content)
            if not isinstance(answer, dict) or not all(k in answer for k in ("category","intent","reply")): raise ValueError()
            out["answer"] = {"category":str(answer["category"]).strip().upper(),"intent":str(answer["intent"]).strip().lower(),"reply":answer["reply"]}
        except (ValueError, TypeError, json.JSONDecodeError): out["error"] = "bad_json"
    except requests.Timeout: out.update(t_recv=utcnow(), error="timeout")
    except requests.ConnectionError: out.update(t_recv=utcnow(), error="connect")
    except (OSError, requests.RequestException, KeyError, IndexError, TypeError, json.JSONDecodeError) as e: out.update(t_recv=utcnow(), error="bad_json")
    return out

def main():
    p=argparse.ArgumentParser(); p.add_argument("manifest",type=Path); p.add_argument("texts",type=Path); p.add_argument("output",type=Path); p.add_argument("--model",choices=("baseline","trained"),required=True); p.add_argument("--tag",default=os.getenv("STUDENT_TAG",TAG)); p.add_argument("--token",default=os.getenv("AI_API_KEY","mock-key")); p.add_argument("--url",default=URL); p.add_argument("--validation",action="store_true"); a=p.parse_args()
    with a.manifest.open(newline="",encoding="utf-8") as f: rows=ordered(list(csv.DictReader(f)))
    results=[]
    with ThreadPoolExecutor(max_workers=4) as pool:
        jobs={pool.submit(predict,r,find_text(a.texts,r),a.model,a.tag,a.token,a.url):r for r in rows}
        for future in as_completed(jobs): results.append(future.result())
    by_id={str(x["id"]):x for x in results}; results=[by_id[str(r["id"])] for r in rows]
    if a.validation:
        for result,row in zip(results,rows):
            result["truth"]={"category":row.get("category", ""),"intent":row.get("intent", "")}
    a.output.parent.mkdir(parents=True,exist_ok=True)
    with a.output.open("w",encoding="utf-8") as f:
        for r in results: f.write(json.dumps(r,ensure_ascii=False,separators=(",",":"))+"\n")
if __name__ == "__main__": main()
