# Design · SupportTriage (แทร็ก B · ข้อ 5)

**ป้ายเครื่อง:** `hw-76b-g4jy8g` · **อ้างอิง:** [REQUIREMENTS.md](REQUIREMENTS.md) · [PROBLEM.md](PROBLEM.md) · โจทย์กลาง

2 ฝั่งคุยกันด้วย HTTP ตรง: **เครื่องเรา** (เว็บ · PostgreSQL · Dispatcher) และ **เครื่องที่เช่า 1 โหนด × 2 GPU** (NGINX · vLLM 2 replica) · Dispatcher เป็นฝ่ายเรียกเสมอ · กติกาคิดที่เว็บ โค้ดเดียวทั้ง 2 โหมด

---

## 1. Architecture (Mermaid 1/4)

```mermaid
flowchart LR
  subgraph LOCAL["เครื่องเรา · docker compose"]
    B["เบราว์เซอร์<br/>staff1 · staff2 · reviewer1 · admin1"] -->|"HTTP :3430 + SSE (reply-draft)"| W["web (Next.js)<br/>หน้าเว็บ · API · rules.ts · Dispatcher"]
    W <-->|SQL| DB[("db (PostgreSQL)<br/>users · items (Outbox) · overrides · dispatcher_state · upstream_stats")]
    W -->|"AI_MODE=mock · stream"| NM["nginx (mock) least_conn :8080"]
    NM --> M0["mock-ai-0"]
    NM --> M1["mock-ai-1"]
  end
  subgraph GPU["เครื่องที่เช่า Vast.ai · 2× GPU ≥ 24 GB · label hw-76b-g4jy8g"]
    N["NGINX :8080<br/>API key · least_conn · proxy_buffering off · failover<br/>X-Upstream · X-Request-Id · log_format hw"]
    N --> V0["GPU 0: vLLM 127.0.0.1:8001<br/>Qwen3-4B-Instruct-2507 + LoRA 'trained'"]
    N --> V1["GPU 1: vLLM 127.0.0.1:8002<br/>Qwen3-4B-Instruct-2507 + LoRA 'trained'"]
    REC["recorder.py → evidence-live"]
  end
  W -->|"AI_MODE=gpu · SSH tunnel :18080 → :8080<br/>POST /v1/chat/completions stream + Bearer"| N
```

---

## 2. ER (Mermaid 2/4)

```mermaid
erDiagram
  users ||--o{ batches : submits
  batches ||--|{ items : contains
  items ||--o{ overrides : "has history"
  users ||--o{ overrides : makes
  users {
    int id PK
    text username UK
    text password_hash
    text role "staff | reviewer | admin"
    text unit "U1 | U2 | null"
  }
  batches {
    int id PK
    int user_id FK
    text unit
    bool urgent
    int n_items
    timestamptz created_at
  }
  items {
    bigint id PK
    int batch_id FK
    int item_no "data-item เริ่ม 1"
    text unit
    bool urgent
    text text_raw "ข้อความเต็มรวมส่วนนำ mock"
    int text_len "L"
    text status "QUEUED PROCESSING OK WARN ALERT INVALID ERROR"
    text original_status
    int attempts "0-3"
    bigint seq
    timestamptz next_try_at
    text category
    text intent
    int conf_pct
    int reply_len
    text reply_partial "สะสมระหว่างสตรีม"
    int ttft_ms
    jsonb raw "text logprobs completion_tokens"
    text upstream
    text request_id
    text last_error
    timestamptz created_at
    date local_date "Asia/Bangkok"
    timestamptz finished_at
  }
  overrides {
    bigint id PK
    bigint item_id FK
    int user_id FK
    text old_status
    text new_status
    text reason
    timestamptz created_at
  }
  dispatcher_state {
    int id PK
    bool paused
    int urgent_streak
    bigint next_seq
  }
  upstream_stats {
    text upstream PK
    int count_ok
    timestamptz last_ok_at
    timestamptz last_fail_at
    bool last_failed
  }
```

---

## 3. Sequence (Mermaid 3/4)

```mermaid
sequenceDiagram
  actor S as staff2 (U2)
  participant W as web
  participant DB as PostgreSQL (Outbox)
  participant D as Dispatcher
  participant N as NGINX :8080
  participant V as vLLM (GPU 0 / GPU 1)
  S->>W: POST /api/submit (lines[], urgent)
  W->>W: ตรวจ G1 G2 G3 (ยังไม่แตะ DB)
  W->>DB: BEGIN · advisory lock · นับ P (G6) · INSERT QUEUED · COMMIT
  W-->>S: 201 (หรือ 400 / 429 + Retry-After)
  S->>W: GET /items/:id (EventSource /api/items/:id/stream)
  D->>DB: หยิบตาม G4 · seq · PROCESSING
  D->>N: POST /v1/chat/completions stream:true logprobs:true + Bearer
  N->>V: least_conn (proxy_buffering off)
  loop ทุก chunk
    V-->>N: data: {"choices":[{"delta":{"content":"…"},"logprobs":…}]}
    N-->>D: chunk (+ X-Upstream · X-Request-Id ใน header แรก)
    D->>DB: reply_partial += ส่วนของ reply · ttft_ms (ครั้งแรก)
    W-->>S: SSE event: reply-draft ยาวขึ้น
  end
  V-->>N: data: [DONE] (usage.completion_tokens)
  D->>DB: แปลง JSON → answer · conf_pct · rules.ts → status (JSON ผิด → ERROR ทันที)
  W-->>S: SSE event: final status
```

---

## 4. State ของ 1 รายการ (Mermaid 4/4)

```mermaid
stateDiagram-v2
  [*] --> QUEUED: ผ่าน G1 G2 G3 G6
  QUEUED --> PROCESSING: Dispatcher หยิบ (G4) · attempts+1
  PROCESSING --> STREAMING: chunk แรกมาถึง (ttft_ms)
  STREAMING --> OK: [DONE] · JSON ถูก · rules = OK
  STREAMING --> WARN: rules = WARN
  STREAMING --> ALERT: rules = ALERT
  STREAMING --> INVALID: R4
  PROCESSING --> QUEUED: ล้ม · attempts < 3
  STREAMING --> QUEUED: สตรีมขาดก่อน DONE · attempts < 3
  PROCESSING --> ERROR: ล้ม · attempts = 3
  STREAMING --> ERROR: ล้ม · attempts = 3 หรือ JSON แปลงไม่ได้ (ทันที)
  note right of ALERT
    override โดย reviewer1 (reason ≥ 10 ตัวอักษร)
    เปลี่ยนจาก OK WARN ALERT INVALID
    ไปสถานะใดก็ได้ในกลุ่มเดียวกัน
    original_status ไม่เปลี่ยน
  end note
  OK --> [*]
  WARN --> [*]
  ALERT --> [*]
  INVALID --> [*]
  ERROR --> [*]: ผู้ส่งงานส่งใหม่ได้
```
`STREAMING` เป็นสถานะย่อยภายในของ `PROCESSING` (ในฐานข้อมูลและ `data-status` ยังเป็น `PROCESSING`)

---

## 5. API contract · Dispatcher ↔ NGINX ↔ vLLM

### 5.1 Request (OpenAI-compatible)
```http
POST /v1/chat/completions HTTP/1.1
Authorization: Bearer <AI_API_KEY>
X-Attempt: 1
Content-Type: application/json

{
  "model": "trained",                       // baseline = "Qwen/Qwen3-4B-Instruct-2507" (ไม่มี adapter)
  "messages": [
    {"role": "system", "content": "<system prompt ใน results/train/prompt.md: 11 หมวด + 27 เจตนา + รูปแบบ JSON>"},
    {"role": "user", "content": "<ข้อความลูกค้า (โหมด GPU ส่งข้อความตามจริง)>"}
  ],
  "stream": true,
  "stream_options": {"include_usage": true},
  "temperature": 0,
  "max_tokens": 256,
  "logprobs": true,
  "top_logprobs": 1
}
```

### 5.2 Response (SSE)
```text
data: {"id":"…","choices":[{"index":0,"delta":{"role":"assistant","content":""}}]}
data: {"choices":[{"delta":{"content":"{\""},"logprobs":{"content":[{"token":"{\"","logprob":-0.0001}]}}]}
… (ทีละ token)
data: {"choices":[],"usage":{"prompt_tokens":512,"completion_tokens":74,"total_tokens":586}}
data: [DONE]
```
Header ของคำตอบ: `X-Upstream: 127.0.0.1:8002` · `X-Request-Id: <32 hex>` · `Content-Type: text/event-stream`

ข้อความเต็มที่โมเดลตอบ (`raw.text`) = JSON 1 ก้อน เรียงช่อง: `{"category": "REFUND", "intent": "get_refund", "reply": "…"}`

### 5.3 การหา `conf_pct` จาก logprobs
1. ต่อ token ตามลำดับจนได้ข้อความเต็ม · หาช่วงตัวอักษรของ **ค่า** ของ `category` (ข้อความระหว่างเครื่องหมายคำพูดหลัง `"category": "`)
2. เลือก token ที่ทับช่วงนั้น (ไม่รวมเครื่องหมายคำพูด) → `raw.logprobs` = `[{"token","logprob"}, …]` ตามลำดับ
3. `conf = exp(Σ logprob)` · `conf_pct = floor(conf × 100)` (จำนวนเต็ม 0–100)
4. `raw = {"text", "logprobs", "completion_tokens"}` · `answer = {"category": upper(trim), "intent": lower(trim), "conf_pct", "reply_len": len(trim(reply))}`
- mock ส่ง logprob ของ token หมวดเป็น 1 token ค่า `ln((conf_pct + 0.5) / 100)` (conf 100 ใช้ 0) เพื่อให้ `floor(exp × 100)` ได้ `conf_pct` ตรงโดยไม่โดนปัดลงจากความคลาดเคลื่อนทศนิยม

### 5.4 SSE ไปเบราว์เซอร์
- `GET /api/items/:id/stream` (EventSource) · ส่ง event `draft` ทุกครั้งที่ `reply_partial` เปลี่ยน (poll DB ทุก 100 ms หรือ pub/sub ภายใน process) · event `final` เมื่อได้สถานะสุดท้าย
- หน้า `/items/:id`: `<div data-testid="reply-draft" data-ttft-ms="<int>">` ข้อความเพิ่มขึ้นตาม event
- `reply_partial` = ส่วนของค่า `reply` ที่ได้แล้ว (ตัด JSON ส่วนหน้าออก) · โหมดจำลองได้ `x` เพิ่มทีละ 10 ตัว ทุก 100 ms

### 5.5 NGINX โหมด GPU (เครื่องที่เช่า · `hw/app/ai/serve/nginx.conf`)
```nginx
log_format hw '$request_id|$msec|$upstream_addr|$upstream_response_time|$request_time|$status|$request_method|$uri|hw-76b-g4jy8g';
access_log /root/hw/results/serving/nginx_access.log hw;
error_log  /root/hw/results/serving/nginx_error.log warn;
upstream llm {
  least_conn;
  server 127.0.0.1:8001 max_fails=1 fail_timeout=30s;   # GPU 0
  server 127.0.0.1:8002 max_fails=1 fail_timeout=30s;   # GPU 1
}
server {
  listen 8080;
  client_max_body_size 32m;
  add_header X-Request-Id $request_id always;
  add_header X-Upstream   $upstream_addr always;
  location /v1/ {
    include /etc/nginx/hw_key.conf;      # ตรวจ Bearer · ไม่ commit
    proxy_pass http://llm;
    proxy_http_version 1.1;
    proxy_buffering off;
    proxy_next_upstream error timeout non_idempotent;
    proxy_connect_timeout 2s;
    proxy_read_timeout 60s;
  }
}
```
- `hw_key.conf` สร้างบนเครื่องที่เช่าเท่านั้น (ค่าจาก `AI_API_KEY_B`) · **ไม่ commit** · ไฟล์ `nginx.conf` · `nginx_c1.conf` · `nginx_c2.conf` ที่ commit ลง `results/serving/` ใช้ `<AI_API_KEY>` แทนค่าจริง
- ค่าที่บทเรียนใช้ (รายงานค่าจริงใน `SERVING.md`): `--max-num-seqs 256` · `--gpu-memory-utilization 0.90` · `max_fails=1 fail_timeout=30s`

### 5.6 NGINX โหมดจำลอง (container `nginx` · `hw/app/nginx/templates/default.conf.template`)
ต้องเปิดได้ทันทีหลัง `cp .env.example .env && docker compose up -d --build` **โดยไม่มีไฟล์ที่ไม่ได้ commit** จึงอ่าน key จาก env แทนไฟล์ include
- ใช้ image `nginx:1.27-alpine` · วาง template ที่ `/etc/nginx/templates/default.conf.template` · entrypoint ของ image แทน `${AI_API_KEY}` จาก env ตอนเริ่ม (แทนเฉพาะตัวแปร env ที่มีอยู่ ตัวแปรของ NGINX เช่น `$request_id` ไม่ถูกแทน)
- compose: service `nginx` ได้ `AI_API_KEY` จาก `.env` · `depends_on: [mock-ai-0, mock-ai-1]` (ให้ resolve ชื่อได้ตอนเริ่ม) · mount `./logs:/var/log/hw`
- `.env.example` มี `AI_API_KEY=mock-key` และ `AI_BASE_URL=http://nginx:8080` (web ใช้ค่าเดียวกันส่ง Bearer)
```nginx
log_format hw '$request_id|$msec|$upstream_addr|$upstream_response_time|$request_time|$status|$request_method|$uri|hw-76b-g4jy8g';
access_log /var/log/hw/nginx_access.log hw;     # → hw/app/logs/nginx_access.log
error_log  /var/log/hw/nginx_error.log warn;
upstream llm {
  least_conn;
  server mock-ai-0:8000 max_fails=1 fail_timeout=30s;
  server mock-ai-1:8000 max_fails=1 fail_timeout=30s;
}
server {
  listen 8080;
  client_max_body_size 32m;
  add_header X-Request-Id $request_id always;
  add_header X-Upstream   $upstream_addr always;
  location /v1/ {
    if ($http_authorization != "Bearer ${AI_API_KEY}") { return 401; }
    proxy_pass http://llm;
    proxy_http_version 1.1;
    proxy_buffering off;
    proxy_next_upstream error timeout non_idempotent;
    proxy_connect_timeout 2s;
    proxy_read_timeout 60s;
  }
}
```
- `proxy_buffering off` ทำให้ chunk ของสตรีมถึง Dispatcher ทันที (TC-SSE-1 ต้องเห็นข้อความยาวขึ้นทีละช่วง)
- `proxy_connect_timeout 2s` ทำให้เมื่อ `docker compose stop mock-ai-1` คำขอย้ายไป `mock-ai-0` เร็ว (V16)
- `X-Upstream` ในโหมดจำลองเป็น IP:พอร์ตของ container · `upstream-row` ได้ 2 แถวตามที่ V15 ต้องการ


### 5.7 สคริปต์วัดผลและ loadgen (รันบนเครื่องที่เช่า · ไม่ผ่าน Dispatcher)
- **ยิงผ่าน NGINX เสมอ** `http://127.0.0.1:8080/v1/chat/completions` พร้อม Bearer · ห้ามเรียก upstream ตรง · prompt ชุดเดียวกับ `results/train/prompt.md` · `temperature 0` · `max_tokens 256` · `logprobs true` · `top_logprobs 1`
- `run_eval.py` · ลำดับ `ORDER` · 1 คำขอต่อ 1 รายการ · ส่งพร้อมกัน 4 · timeout 60 วิ · **ไม่ลองซ้ำ ไม่ตัดทิ้ง**
- 1 บรรทัดต่อ 1 `id` ครบตาม `manifest.csv` · ฟิลด์: `tag` `id` `model` (`baseline`/`trained`) `request_id` `x_upstream` `t_send` `t_recv` (ISO 8601 UTC มิลลิวินาที) `status` (HTTP · 0 เมื่อเชื่อมต่อไม่ได้/timeout) `raw` `answer` `error` · `val_predictions.jsonl` เพิ่ม `truth` (`category` `intent` จาก Dataset)
- `request_id` `x_upstream` อ่านจาก header ของคำตอบตามที่ได้รับ (ไม่มี → `null`) · หลายที่อยู่คั่นจุลภาคให้บันทึกตามจริง
- `raw` = `{"text": ข้อความเต็ม, "logprobs": [{"token","logprob"}… เฉพาะ token ของค่า category ตามลำดับ], "completion_tokens": n}` · `answer` คำนวณซ้ำจาก `raw` ได้ (K9)
- ล้มเหลว (HTTP ≠ 200 · timeout · JSON แปลงไม่ได้) → `answer: null` · `error` = สาเหตุ (`http_<code>` · `timeout` · `connect` · `bad_json`) · `raw` เก็บเท่าที่ได้ (ข้อความดิบช่วยวิเคราะห์ใน COMPARE.md)
- ไม่สตรีมก็ได้สำหรับ eval (`stream: false`) แต่ต้องได้ logprobs ชุดเดียวกัน · เขียนไฟล์ตรงลง `~/hw/results/quality/` ขณะรัน
- `loadgen.py` · `stream: true` · `stream_options: {"include_usage": true}` · `loadgen_raw.jsonl` 1 บรรทัดต่อทุกคำขอ: `tag` `request_id` `x_upstream` `status` `error` `config` `n` `run` `user` `item_id` `level_start` `t_start` `t_first` (chunk แรกที่มีข้อความ) `t_end` `completion_tokens` `stream_broken` · error = HTTP ≠ 200 · timeout · สตรีมขาดก่อน `[DONE]` · `completion_tokens < 2`

---

## 6. Outbox และ Dispatcher (G3 · G4 · G5 · G6)

### 6.1 รับชุด (G1 G2 G3 G6)
1. แยก `submit-text` ตาม `\n` (ตัด `\r`) · ตัดบรรทัดว่าง**ท้ายสุด**ที่เกิดจากการกด Enter ครั้งสุดท้ายเท่านั้น · บรรทัดว่างแทรกกลาง → ปฏิเสธ
2. ต่อบรรทัด: trim หัวท้าย → ตัดส่วนนำ `^\[\[[A-Za-z_]+:\d{1,3}:\d{1,4}\]\] ?` (โหมดจำลอง) → trim อีกครั้ง → L · ตรวจ G2 (1 ≤ L ≤ 500) · G1 (1–30) · G3 (ด่วน ≤ 5)
   - regex ส่วนนำเก็บไว้ที่เดียว `hw/app/shared/mock_prefix.json` (`{"pattern": "…"}`) · `web/lib/text.ts` และ `mock-ai/server.py` อ่านไฟล์นี้ทั้งคู่ · มีเทสหน่วยทั้ง 2 ฝั่งด้วยข้อความชุดเดียวกัน (TEST-DATA ส่วน 2) ว่าได้ L และ category/conf/len ตรงกัน
   - ข้อความที่ส่งให้ upstream = บรรทัดหลัง trim (รวมส่วนนำ) · `data-item` = ลำดับบรรทัดในชุด เริ่มที่ 1
3. `BEGIN` · `pg_advisory_xact_lock(42)` · ชุดปกติ: P + n > 200 → `ROLLBACK` · 429 + `Retry-After = max(60, ceil((P+n-200)/8)*60)` · ผ่าน → INSERT → `COMMIT` → 201

### 6.2 เลือกรายการ (G4)
ใน transaction ที่ถือ `pg_advisory_xact_lock(43)`:
```text
if มีด่วนรอ and (ไม่มีปกติรอ or urgent_streak < 4): เลือกด่วนเก่าสุด · streak += 1
elif มีปกติที่ถึงเวลา (next_try_at ≤ now): เลือกปกติเก่าสุด · streak = 0
else: ไม่มีงานรอบนี้ (ครบด่วน 4 แล้วแต่ปกติที่รอยังไม่ถึงเวลาลองใหม่ · รอสูงสุด 1 วิ)
UPDATE status='PROCESSING', attempts+1, seq = COALESCE(seq, next_seq++)
```
- "มีด่วนรอ" = QUEUED ด่วนที่ `next_try_at ≤ now` · "มีปกติรอ" = QUEUED ปกติทุกแถว (รวมที่รอลองใหม่) ตามความหมาย "เมื่อมีรายการปกติรออยู่" ของ G4
- worker พร้อมกัน 10 ตัว (mock สตรีม ~1.2 วิ/รายการ → 30 รายการ ≈ 4 วิ + คิว)
- `paused=true` → ไม่เลือกงาน · `reset` → ล้าง items · batches · overrides · upstream_stats · ตั้ง `next_seq=1` · `urgent_streak=0` · `paused=false` · คงตาราง users (รายการแรกหลัง reset ได้ `data-seq=1`)

### 6.3 ลองซ้ำ (G5)
- ล้มเหลวที่ลองซ้ำ = HTTP ≠ 200 · ไม่ได้ `[DONE]` ภายใน 60 วิ · สตรีมขาดก่อน `[DONE]`
- **JSON แปลงไม่ได้** (สตรีมครบแต่ไม่ใช่ JSON ที่มี `category` `intent` `reply`) → `ERROR` ทันที `answer = null` ไม่ลองซ้ำ (ไฟล์โจทย์หัวข้อ 4)
- `attempts < 3` → `QUEUED` (`reply_partial` ล้าง · `next_try_at = now + 1s`) · `attempts = 3` → `ERROR` · `answer = null`
- mock: `fail2` → 500 เมื่อ `X-Attempt ≤ 2` · `poison` → 500 ทุกครั้ง

### 6.4 `/telemetry`
- อัปเดต `upstream_stats` จาก `X-Upstream` ทุกคำตอบ: ค่าหลายที่อยู่ (`a, b`) = ที่อยู่ก่อนหน้าล้ม ที่อยู่สุดท้ายตอบ · คำตอบ 200 → `count_ok+1` `last_ok_at=now` `last_failed=false` · ที่อยู่ที่ล้ม → `last_fail_at=now` `last_failed=true`
- `data-state` = `down` เมื่อ `last_failed=true` หรือ (`last_ok_at` เก่ากว่า 30 วิ และ upstream อื่นมี `last_ok_at` ภายใน 30 วิ) · อื่น ๆ `up`
- `data-count` = `count_ok` ตั้งแต่ reset
- หน้า `/telemetry` ไม่แสดงข้อความลูกค้า (US-16)

---

## 7. ข้อกำหนดของเว็บเพื่อการตรวจ (5 ส่วน · คัดจากโจทย์กลาง)

### ส่วนที่ 1 · การเปิดระบบ
```bash
cd hw/app
cp .env.example .env
docker compose up -d --build
```
- `GET http://127.0.0.1:3430/api/health` → 200 `{"status":"ok"}` ภายใน 600 วินาที
- `.env.example`: `AI_MODE=mock` · `ENABLE_TEST_API=1` · `TEST_KEY=hw-test-key` · `BUG_MODE=0` · `MOCK_DELAY_MS=200` · `STUDENT_TAG=hw-76b-g4jy8g` · `AI_BASE_URL=http://nginx:8080` · `AI_API_KEY=mock-key` (ค่าสำหรับโหมดจำลองเท่านั้น · ไฟล์ที่ต้องใช้ทั้งหมดอยู่ใน repo ไม่มี include ไฟล์ที่ไม่ commit)
- service: `web` · `db` · `nginx` · `mock-ai-0` · `mock-ai-1` · log ที่ `hw/app/logs/nginx_access.log`
- ชุด 30 รายการได้สถานะสุดท้ายครบภายใน 60 วินาที

### ส่วนที่ 2 · บัญชีทดสอบ (รหัสผ่าน `Hw-test-pass`)
| ชื่อผู้ใช้ | บทบาท | หน่วยงาน |
|---|---|---|
| `staff1` | ผู้ส่งงาน | `U1` (ทีมอีเมล) |
| `staff2` | ผู้ส่งงาน | `U2` (ทีมแชต) |
| `reviewer1` | ผู้ตรวจทาน | ทุกหน่วยงาน |
| `admin1` | ผู้ดูแลระบบ | — |

### ส่วนที่ 3 · ตัวประมวลผลจำลองและ API ทดสอบ
- contract เดียวกับข้อ 5 (สตรีม SSE · logprobs) · ผลจากส่วนนำ `[[<CATEGORY>:<conf_pct>:<reply_len>]]` · ไม่มีส่วนนำ = `ORDER` / 90 / 120 · intent = เจตนาแรกของหมวด (`ACCOUNT→create_account` `ORDER→cancel_order` `REFUND→check_refund_policy` `CONTACT→contact_customer_service` `INVOICE→check_invoice` `PAYMENT→check_payment_methods` `FEEDBACK→complaint` `DELIVERY→delivery_options` `SHIPPING→change_shipping_address` `SUBSCRIPTION→newsletter_subscription` `CANCEL→check_cancellation_fee` · หมวดนอกรายการ → `unknown` ซึ่งเป็น **การตัดสินใจของทีม** โจทย์ไม่กำหนด และไม่มีผลต่อสถานะเพราะ R4 ตัดสินเป็น `INVALID` อยู่แล้ว)
- สตรีม reply เป็น `x` × `reply_len` แบ่ง chunk ละ 10 ตัว ห่าง 100 ms · หน่วงก่อนเริ่ม `MOCK_DELAY_MS`
- `poison` → 500 ทุกครั้ง · `fail2` → 500 ใน 2 ครั้งแรก แล้วปกติครั้งที่ 3
- `POST /api/test/reset` · `POST /api/test/dispatcher {"paused": bool}` · ต้อง `ENABLE_TEST_API=1` และ `X-Test-Key: hw-test-key`

### ส่วนที่ 4 · หน้าเว็บและ `data-testid`
| หน้า | เส้นทาง | `data-testid` |
|---|---|---|
| เข้าสู่ระบบ | `/login` | `login-username` · `login-password` · `login-submit` · `login-error` |
| ส่งงาน | `/submit` | `submit-text` (textarea 1 บรรทัด = 1 ข้อความ) · `submit-urgent` · `submit-send` · `submit-error` |
| ผล | `/results` | `result-row` · `override-open` |
| รายละเอียด | `/items/:id` | `reply-draft` (+ `data-ttft-ms`) |
| แก้ผล | กล่องโต้ตอบ | `override-status` · `override-reason` · `override-submit` · `override-error` |
| รายงาน | `/report` | `report-date` · `report-row` · `report-export-csv` |
| สถานะระบบ | `/telemetry` | `telemetry-pending` · `upstream-row` |
| ทุกหน้า | — | `build-stamp` |

| องค์ประกอบ | แอตทริบิวต์ | ความหมาย (คัดจากโจทย์กลาง) |
|---|---|---|
| `result-row` (มีลิงก์ไป `/items/:id`) | `data-item` | ลำดับของข้อความในชุด เริ่มที่ 1 |
| | `data-unit` | `U1` / `U2` |
| | `data-urgent` | `true` / `false` |
| | `data-status` | สถานะปัจจุบัน (หลังแก้ผล): `QUEUED` `PROCESSING` `OK` `WARN` `ALERT` `INVALID` `ERROR` |
| | `data-original-status` | สถานะจากโมเดล+กติกาก่อนแก้ผล (ว่างจนกว่าจะได้สถานะสุดท้าย) |
| | `data-seq` | เลขลำดับที่ Dispatcher หยิบครั้งแรก เริ่มที่ 1 เพิ่มทีละ 1 ทั้งระบบ · ว่างเมื่อยังไม่ถูกหยิบ · ไม่เปลี่ยนเมื่อลองซ้ำ |
| | `data-attempts` | จำนวนครั้งที่ส่ง 0–3 |
| | `data-upstream` | ค่า `X-Upstream` ของคำตอบล่าสุด |
| | `data-request-id` | ค่า `X-Request-Id` ของคำตอบล่าสุด |
| `report-row` (1 แถวต่อทีม) | `data-unit` | `U1` / `U2` |
| | `data-ok-rate` | เช่น `90.0` หรือ `NA` (G9) |
| | `data-alert` | `red` / `none` (G10) |
| | `data-total` | จำนวนรายการที่ได้สถานะสุดท้ายแล้ว = OK + WARN + ALERT + INVALID + ERROR (ไม่นับ QUEUED/PROCESSING) |
| | `data-n-ok` `data-n-warn` `data-n-alert` `data-n-invalid` `data-n-error` | จำนวนแต่ละสถานะ (หลังแก้ผล) ของวันที่เลือก |
| `upstream-row` (1 แถวต่อ upstream) | `data-upstream` | ค่าเดียวกับ `X-Upstream` |
| | `data-state` | `up` / `down` · `down` เมื่อคำขอล่าสุดที่ส่งไป upstream นี้ล้มเหลว หรือไม่มีคำตอบจาก upstream นี้ใน 30 วินาทีล่าสุดขณะที่ upstream อื่นมี (§6.4) |
| | `data-count` | จำนวนคำตอบที่ได้จาก upstream นี้ตั้งแต่ reset |
| `telemetry-pending` | ข้อความ | จำนวนรายการ **ปกติ** ที่ `QUEUED` + `PROCESSING` (ค่าเดียวกับ P ของ G6) |
| `reply-draft` | ข้อความ + `data-ttft-ms` | คำตอบร่างที่ยาวขึ้นระหว่างสตรีม (SSE) · `data-ttft-ms` = มิลลิวินาทีจาก Dispatcher ส่งคำขอถึง chunk แรกที่มีข้อความ (จำนวนเต็ม > 0) |
| `build-stamp` | ข้อความ | `STUDENT_TAG` · `AI_MODE` · รหัส commit แบบสั้น · เวลา UTC ของเซิร์ฟเวอร์ · (โหมด GPU) instance id ของ Vast.ai |

- `/results` ไม่แบ่งหน้า ≥ 300 แถว ใหม่อยู่บน · `/report` เปิดมาเป็นวันนี้ (Asia/Bangkok) · `total` = OK+WARN+ALERT+INVALID+ERROR
- ปฏิเสธ → `submit-error` / `override-error` ไม่บันทึกรายการใด · G6 → 429 + `Retry-After`
- ไม่มีสิทธิ์ → `/login` หรือ 403

### ส่วนที่ 5 · ชุดทดสอบของผู้สอน (V1–V17)
| รหัส | ตรวจ | รองรับด้วย |
|---|---|---|
| V1 | health · ล็อกอิน · รหัสผิด · รายการปกติ OK | ข้อความไม่มีส่วนนำ → ORDER/90/120 → OK |
| V2–V5 | R1–R4 ค่าขอบ 3 จุด | `rules.ts` + mock ส่วนนำ |
| V6 | G7 | max severity |
| V7 | G1 G2 | 6.1 |
| V8 | G3 · `data-urgent` | 6.1 |
| V9 | G4 | 6.2 |
| V10 | G5 | 6.3 |
| V11 | G6 | 6.1 |
| V12 | G8 | FR-07 |
| V13 | G9 G10 G11 | FR-08 |
| V14 | G12 | FR-10 |
| V15 | 2 upstream count > 0 | 6.4 |
| V16 | stop mock-ai-1 | `proxy_next_upstream` + G5 |
| V17 | BUG_MODE ≥ 3 กติกา | `BUGS-SECRET.md` |

---

## 8. โครงซอร์สเป้าหมาย `hw/app/`
```text
hw/app/
├── docker-compose.yml · .env.example
├── web/        Next.js (app/ · app/items/[id] · app/api/items/[id]/stream · lib/rules.ts · lib/parse.ts · dispatcher/ · db/schema.sql)
├── nginx/      templates/default.conf.template (โหมดจำลอง · §5.6 · key จาก env)
├── mock-ai/    server.py (FastAPI · SSE · logprobs · fail2/poison)
├── logs/
├── dashboard/
└── ai/         train/ (make_split · prompt · train) · serve/ (serve.sh · cluster) · eval/ · loadgen/ · tests/
```
