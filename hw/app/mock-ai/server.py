import asyncio
import json
import math
import os
import re
from pathlib import Path

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import StreamingResponse

app = FastAPI()
PREFIX_SPEC = json.loads((Path(__file__).resolve().parent.parent / "shared" / "mock_prefix.json").read_text())
PREFIX = re.compile(PREFIX_SPEC["pattern"])
INTENTS = {
    "ACCOUNT": "create_account", "ORDER": "cancel_order", "REFUND": "check_refund_policy",
    "CONTACT": "contact_customer_service", "INVOICE": "check_invoice", "PAYMENT": "check_payment_methods",
    "FEEDBACK": "complaint", "DELIVERY": "delivery_options", "SHIPPING": "change_shipping_address",
    "SUBSCRIPTION": "newsletter_subscription", "CANCEL": "check_cancellation_fee",
}


def parse_prompt(messages):
    user = next((m.get("content", "") for m in reversed(messages or []) if m.get("role") == "user"), "")
    match = PREFIX.match(user)
    if not match:
        return "ORDER", 90, 120
    category, conf, length = match.groups()
    category = category.upper()
    return category, min(100, int(conf)), int(length)


def event(data):
    return "data: " + json.dumps(data, separators=(",", ":"), ensure_ascii=False) + "\n\n"


@app.post("/v1/chat/completions")
async def chat_completions(request: Request, x_attempt: int = Header(1, alias="X-Attempt")):
    body = await request.json()
    messages = body.get("messages", [])
    user = next((m.get("content", "") for m in reversed(messages) if m.get("role") == "user"), "")
    if "poison" in user:
        raise HTTPException(status_code=500, detail="mock poison")
    if "fail2" in user and x_attempt <= 2:
        raise HTTPException(status_code=500, detail="mock fail2")

    category, conf, reply_len = parse_prompt(messages)
    intent = INTENTS.get(category, "unknown")
    delay = max(0, int(os.getenv("MOCK_DELAY_MS", "200"))) / 1000
    include_usage = bool((body.get("stream_options") or {}).get("include_usage"))

    async def stream():
        if delay:
            await asyncio.sleep(delay)
        yield event({"id": "mock", "choices": [{"index": 0, "delta": {"role": "assistant", "content": ""}}]})
        prefix = '{"category":"'
        yield event({"choices": [{"index": 0, "delta": {"content": prefix}, "logprobs": {"content": []}}]})
        token = category
        lp = 0.0 if conf == 100 else math.log((conf + 0.5) / 100)
        yield event({"choices": [{"index": 0, "delta": {"content": token}, "logprobs": {"content": [{"token": token, "logprob": lp}]}}]})
        suffix = f'","intent":"{intent}","reply":"'
        yield event({"choices": [{"index": 0, "delta": {"content": suffix}, "logprobs": {"content": []}}]})
        reply = "x" * reply_len
        for start in range(0, reply_len, 10):
            chunk = reply[start:start + 10]
            yield event({"choices": [{"index": 0, "delta": {"content": chunk}, "logprobs": {"content": []}}]})
            if start + 10 < reply_len:
                await asyncio.sleep(0.1)
        yield event({"choices": [{"index": 0, "delta": {"content": '"}'}, "logprobs": {"content": []}}]})
        if include_usage:
            yield event({"choices": [], "usage": {"prompt_tokens": 1, "completion_tokens": reply_len + 1, "total_tokens": reply_len + 2}})
        yield "data: [DONE]\n\n"

    return StreamingResponse(stream(), media_type="text/event-stream")
