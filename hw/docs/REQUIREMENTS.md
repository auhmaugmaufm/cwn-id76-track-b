# Requirements · SupportTriage (แทร็ก B · ข้อ 5)

**ระบบ:** SupportTriage · **เลขผู้สอบ:** 76 · **ป้ายเครื่อง (`tag`):** `hw-76b-g4jy8g`
**nonce:** `g4jy8geud7qr` · **SEED:** `1313586036` (= `int(sha256(nonce)[:8], 16)`)
**อ้างอิง:** [USER-STORIES.md](USER-STORIES.md) · [PROBLEM.md](PROBLEM.md) · โจทย์กลาง `05_Final_Homework/README.md`

นิยามที่ใช้ทั้งเอกสาร
- 11 หมวด: `ACCOUNT` `ORDER` `REFUND` `CONTACT` `INVOICE` `PAYMENT` `FEEDBACK` `DELIVERY` `SHIPPING` `SUBSCRIPTION` `CANCEL` · **หมวดเรื่องเงิน** = `CANCEL` `REFUND` `PAYMENT` · หมวดอื่น 8 หมวด = ที่เหลือ
- `answer = {"category", "intent", "conf_pct", "reply_len"}` · `conf_pct = ⌊exp(Σ logprob ของ token ที่ประกอบเป็นค่า category) × 100⌋` (ห้ามให้โมเดลพิมพ์ความมั่นใจเอง)
- **L** = จำนวนตัวอักษร (Unicode code point) ของข้อความลูกค้าหลังตัดช่องว่างหัวท้าย · โหมดจำลอง: ส่วนนำ `[[…]]` และช่องว่างที่ตามมาไม่นับใน L และไม่นับในเพดาน 500
- ค่าขอบร้อยละเทียบด้วยจำนวนเต็ม (60.0 → 600 ในหน่วย 1/10 %)

---

## 1. Functional Requirements (FR)

| รหัส | ชื่อ | รายละเอียด |
|---|---|---|
| FR-01 | เข้าสู่ระบบ | `/login` (`login-username` `login-password` `login-submit` `login-error`) · session cookie `HttpOnly` |
| FR-02 | ส่งข้อความเป็นชุด | `/submit` (`submit-text` textarea 1 บรรทัด = 1 ข้อความ · `submit-urgent` · `submit-send` · `submit-error`) · `POST /api/submit` ตรวจ G1 G2 G3 G6 แบบ atomic · ผิดข้อใดปฏิเสธทั้งชุด |
| FR-03 | Outbox | 1 แถวต่อ 1 ข้อความใน `items` สถานะ `QUEUED` · เก็บข้อความเต็ม (รวมส่วนนำ) · `item_no` = ลำดับบรรทัดในชุด (เริ่ม 1 → `data-item`) · `unit` · `urgent` · วัน Asia/Bangkok |
| FR-04 | Dispatcher + สตรีม | หยิบงานตาม G4 (`FOR UPDATE SKIP LOCKED`) · `POST {AI_BASE_URL}/v1/chat/completions` `stream:true` `logprobs:true` `top_logprobs:1` `temperature:0` `max_tokens:256` + `Authorization: Bearer` · อ่าน `X-Request-Id` `X-Upstream` · เก็บ chunk สะสมเป็น `reply_partial` และวัด `ttft_ms` (ส่งคำขอ → chunk แรกที่มีข้อความ) · ลองซ้ำตาม G5 |
| FR-05 | แปลงคำตอบและกติกา | แปลง `raw.text` เป็น JSON `{"category","intent","reply"}` → `answer` (`category` ตัวพิมพ์ใหญ่ตัดช่องว่าง · `intent` ตัวพิมพ์เล็ก · `reply_len` = ความยาว reply หลัง trim) · **JSON แปลงไม่ได้ (คำตอบ HTTP 200 สตรีมครบ แต่ไม่ใช่ JSON ที่มี `category` `intent` `reply`) → `answer=null` และสถานะ `ERROR` ทันที ไม่ลองซ้ำ** (ตามไฟล์โจทย์หัวข้อ 4 · ส่ง temperature 0 ซ้ำได้คำตอบเดิม) · โมดูลเดียว `web/lib/rules.ts` คิด R1–R4 + G7 |
| FR-06 | หน้า `/results` และรายละเอียด | ทุกรายการที่มีสิทธิ์ในหน้าเดียว ไม่แบ่งหน้า (≥ 300 แถว) ใหม่อยู่บน · `result-row` มี `data-item` `data-unit` `data-urgent` `data-status` `data-original-status` `data-seq` `data-attempts` `data-upstream` `data-request-id` · หน้า `/items/[id]` แสดง `category` `intent` `conf_pct` และ `reply-draft` (SSE จากเว็บ ข้อความเพิ่มขึ้นระหว่างโมเดลตอบ) พร้อม `data-ttft-ms` |
| FR-07 | แก้ผล | `override-open` เฉพาะ `reviewer1` · `override-status` `override-reason` `override-submit` `override-error` · `overrides` เพิ่มอย่างเดียว (G8) |
| FR-08 | หน้า `/report` | `report-date` (ค่าเริ่ม = วันนี้ Asia/Bangkok) · `report-row` ต่อทีม (`data-unit` `data-ok-rate` `data-alert` `data-total` `data-n-ok` `data-n-warn` `data-n-alert` `data-n-invalid` `data-n-error`) · **`total` = จำนวนรายการที่ได้สถานะสุดท้ายแล้ว = OK + WARN + ALERT + INVALID + ERROR (ไม่นับ QUEUED/PROCESSING)** · `report-export-csv` (G11) |
| FR-09 | หน้า `/telemetry` | เฉพาะ `admin1` · `telemetry-pending` · `upstream-row` (`data-upstream` `data-state` `data-count`) · ไม่แสดงข้อความลูกค้า |
| FR-10 | สิทธิ์ | หน้า (redirect `/login` หรือ 403) และ API (401/403) ตาม G12 |
| FR-11 | build-stamp + health | `build-stamp` ทุกหน้า: `STUDENT_TAG` · `AI_MODE` · commit สั้น · UTC · instance id (โหมด GPU) · `GET /api/health` → 200 `{"status":"ok"}` |
| FR-12 | โหมดจำลอง + Test API | service `web` `db` `nginx` `mock-ai-0` `mock-ai-1` · mock อ่านส่วนนำ `[[CAT:conf:len]]` (ไม่มี = `ORDER:90:120`) · intent = เจตนาแรกของหมวด · สตรีม reply เป็น `x` × len แบ่ง chunk ละ 10 ตัวอักษร ห่าง 100 ms · `poison` → 500 ทุกครั้ง · `fail2` → 500 สองครั้งแรก · Test API `reset` / `dispatcher` |
| FR-13 | BUG_MODE | `BUG_MODE=1` ทำให้ 3 กติกาผิดที่ค่าขอบตาม `BUGS-SECRET.md` |
| FR-14 | เทรนโมเดล | bitext split `train` 26,872 แถว · กองเทรน i mod 10 ∈ 0–7 · กอง val = 8 · **ห้าม 9** · train 8,000 / val 800 ด้วย `sorted(random.Random(SEED).sample(กอง, n))` · `Qwen/Qwen3-4B-Instruct-2507` + LoRA/QLoRA · เป้าหมาย JSON `{"category","intent","reply"}` (reply = `response[:300]`) · system prompt มี 11 หมวด 27 เจตนา (`prompt.md`) · baseline = ไม่ใส่ adapter |
| FR-15 | Serving + วัดผล | vLLM 1 replica/GPU พอร์ต `8001` (GPU0) `8002` (GPU1) หลัง NGINX `:8080` `least_conn` `proxy_buffering off` · วัดคุณภาพชุดลับ 200 ข้อความ (ผ่าน NGINX · ไม่ลองซ้ำ ไม่ตัดทิ้ง · ล้มเหลว/JSON ผิดบันทึก `answer: null` + `error` · DESIGN §5.7) · loadgen สตรีม c1/c2/c3 · failover |

---

## 2. Business Rules (BR) · 16 ข้อ

### 2.1 กติกากลาง G1–G12

| รหัส | เรื่อง | กติกา | ค่าขอบ 3 จุด |
|---|---|---|---|
| **G1** | ขนาดชุด | 1–30 ข้อความ | 29 → รับ · **30 → รับ** · 31 → ปฏิเสธทั้งชุด · 0 → ปฏิเสธ |
| **G2** | ขนาดรายการ | ข้อความ 1–500 ตัวอักษร · บรรทัดว่าง (0) ปฏิเสธ · มีรายการใดผิด ปฏิเสธทั้งชุด | 499 → รับ · **500 → รับ** · 501 → ปฏิเสธ · บรรทัดว่าง (0) → ปฏิเสธ · 1 → รับ |
| **G3** | งานด่วน | ติ๊กด่วนทั้งชุด · ชุดด่วนไม่เกิน 5 | 4 → รับ · **5 → รับ** · 6 → ปฏิเสธทั้งชุด |
| **G4** | ลำดับ 4 : 1 | ด่วนก่อนปกติ · มีปกติรอ ด่วนติดกันไม่เกิน 4 · ในกลุ่มเรียงตามเวลารับ · วัดจาก `data-seq` | ด่วนติดกัน 3 → ถัดไปด่วนได้ · **ด่วนติดกัน 4 → ถัดไปต้องปกติ** · ไม่มีปกติรอ → ด่วนติดกันกี่รายการก็ได้ |
| **G5** | ลองซ้ำ 3 ครั้ง | ไม่สำเร็จ = HTTP ≠ 200 · เกิน 60 วิ (ถึง chunk สุดท้าย) · สตรีมขาดก่อน `[DONE]` · ส่งรวม ≤ 3 ครั้ง · ครบ 3 → `ERROR` · (JSON แปลงไม่ได้ไม่นับเป็นการล้มที่ต้องลองซ้ำ → `ERROR` ทันที ดู FR-05) | ล้ม 1 แล้วสำเร็จ → `attempts=2` · **ล้ม 2 แล้วสำเร็จ → `attempts=3` ผลปกติ** · ล้ม 3 → `ERROR` `attempts=3` |
| **G6** | เพดาน 429 | P = ปกติ `QUEUED`+`PROCESSING` · รับเมื่อ P + n ≤ 200 · เกิน → 429 + `Retry-After` = max(60, ⌈(P + n − 200) ÷ 8⌉ × 60) · ด่วนไม่นับ ไม่ถูกปฏิเสธ | 199 → รับ · **200 → รับ** · 201 → 429 `Retry-After: 60` · (เกิน 9 → 120 · เกิน 17 → 180) |
| **G7** | ลำดับสถานะ | `INVALID` > `ALERT` > `WARN` > `OK` | `[[PAYMENT:90:10]] card declined` (R1 + R3) → `ALERT` · `[[REFUND:90:120]] hi` (R4 + R1) → `INVALID` · `[[BILLING:90:120]] refund please` → `INVALID` |
| **G8** | การแก้ผล | ผู้ตรวจทานเท่านั้น · เหตุผล ≥ 10 ตัวอักษร · เก็บสถานะเดิม ผู้แก้ เวลา | 9 → ปฏิเสธ · **10 → รับ** · 11 → รับ |
| **G9** | อัตราปกติ | OK ÷ (OK + WARN + ALERT) × 100 ปัดครึ่งขึ้น 1 ตำแหน่ง · สถานะหลังแก้ · ไม่นับ INVALID ERROR · ตัวหาร 0 → `NA` · วัน = วันที่ส่ง Asia/Bangkok | ตัวหาร 0 → `NA` · 2/3 → `66.7` · 0.05 → `0.1` |
| **G10** | สีแดง | อัตราปกติ **< 60.0** → `red` · `NA` ไม่แดง | **59.9 → red** · **60.0 → none** · 60.1 → none |
| **G11** | CSV | `date,unit,total,ok,warn,alert,invalid,error,ok_rate` | หัว 9 คอลัมน์ตามลำดับ · ตัวเลขตรง `report-row` |
| **G12** | สิทธิ์ | ผู้ส่งงาน: ส่ง + ดูทีมตัวเอง · ผู้ตรวจทาน: ดูทุกทีม แก้ผล รายงาน · ผู้ดูแลระบบ: `/telemetry` อย่างเดียว | `staff2` ไม่เห็น `U1` · `admin1` ส่งงาน/แก้ผลไม่ได้ · `staff1` เปิด `/telemetry` ไม่ได้ |

### 2.2 กติกาเฉพาะ R1–R4

| รหัส | เรื่อง | เงื่อนไข → สถานะ | ค่าขอบ 3 จุด |
|---|---|---|---|
| **R1** | เรื่องเงิน | หมวดเงิน และ `conf_pct` ≥ 75 → `ALERT` · < 75 → `WARN` | `[[REFUND:74:120]] refund please` → WARN · `[[REFUND:75:120]] refund please` → ALERT · `[[REFUND:76:120]] refund please` → ALERT |
| **R2** | ไม่มั่นใจ | หมวดอื่น 8 หมวด และ `conf_pct` < 60 → `WARN` · ≥ 60 → `OK` | `[[ORDER:59:120]] where is it` → WARN · `[[ORDER:60:120]] where is it` → OK · `[[ORDER:61:120]] where is it` → OK |
| **R3** | คำตอบร่างสั้น | `reply_len` < 20 → อย่างน้อย `WARN` | `[[ORDER:90:19]] where is it` → WARN · `[[ORDER:90:20]] where is it` → OK · `[[ORDER:90:21]] where is it` → OK |
| **R4** | ข้อความใช้ไม่ได้ | L < 5 หรือ `category` ไม่อยู่ใน 11 หมวด → `INVALID` | `help` (L 4) → INVALID · `helps` (5) → OK · `help!!` (6) → OK |

---

## 3. Non-Functional Requirements (NFR · 8 ข้อ)

| รหัส | หมวด | ข้อกำหนด |
|---|---|---|
| NFR-01 | Serving SLO | ทุกขั้นของ loadgen (สตรีม · warm-up 10 + วัด 60 วิ ผ่าน `:8080`) ผ่านเมื่อ **p95 `ttft_ms` ≤ 2000 ms** และ **p5 `speed_tps` ≥ 15.0 token/วินาที** และ **error rate < 1%** · `max_tokens` 256 |
| NFR-02 | คุณภาพโมเดล | บนชุดลับ 200 ข้อความ: **`macro_f1_category` ≥ 0.850** และ **trained − baseline ≥ 0.050** |
| NFR-03 | Failover | แบบที่ 3 หยุด GPU 1 (`8002`) ที่วินาที 30 ของ 90 → **error ช่วง [40, 90) = 0** · โหมดจำลอง stop `mock-ai-1` → ส่ง 20 ข้อความไม่มี `ERROR` |
| NFR-04 | การเปิดระบบ | 3 คำสั่ง → `/api/health` 200 ภายใน **600 วินาที** · ชุด **30 ข้อความได้สถานะสุดท้ายภายใน 60 วินาที** (mock: หน่วง 0.2 วิ + สตรีม 120 ตัวอักษร 1.2 วิ ≈ 1.4 วิ/รายการ · ทำทีละรายการ 30 × 1.4 ≈ 42 วิ ก็ทัน · ตั้ง worker พร้อมกัน 10 ตัวเพื่อเผื่อการลองซ้ำ (G5) และ `reply_len` ที่ยาวกว่า 120) |
| NFR-05 | ความปลอดภัย | `Authorization: Bearer <AI_API_KEY>` ทุกคำขอ (NGINX ตอบ 401 ถ้าไม่ตรง) · key ไม่อยู่ในโค้ดหรือหน้าเว็บ · ห้าม commit `.env` token storage state · ข้อความชุดลับห้ามส่งออกนอกเครื่องที่เช่า · `/telemetry` ไม่แสดงข้อความลูกค้า |
| NFR-06 | ความถูกต้องและร่องรอย | `FOR UPDATE SKIP LOCKED` · `overrides` เพิ่มอย่างเดียว · บันทึก `X-Request-Id` `X-Upstream` ตามที่ได้รับ · `log_format hw` ช่องสุดท้าย `hw-76b-g4jy8g` |
| NFR-07 | ทำซ้ำได้ | SEED `1313586036` · split คำนวณซ้ำได้ · ไม่ใช้แถว i mod 10 = 9 และแถวนอกรายการที่เลือก · prompt ชุดเดียวทั้ง baseline/trained/loadgen · ช่วง `train` ≤ **60 นาที** (เป้า 45) |
| NFR-08 | ทดสอบได้ | `data-testid` / `data-*` ครบ · `/results` ≥ 300 แถว · ค่ากติกาอยู่ใน `web/lib/rules.ts` ไฟล์เดียว |

---

## 4. Traceability: User Story → Requirement

| User Story | ลำดับ | FR | BR | NFR |
|---|---|---|---|---|
| US-01 วางเป็นชุด 1–30 | Must | FR-02 FR-03 | G1 | NFR-04 |
| US-02 ≤ 500 ตัวอักษร | Must | FR-02 | G2 | NFR-06 |
| US-03 ชุดด่วน ≤ 5 | Must | FR-02 FR-03 | G3 | NFR-06 |
| US-04 ด่วน 4 : 1 | Must | FR-04 | G4 | NFR-06 |
| US-05 คิวเต็ม 429 | Must | FR-02 | G6 | NFR-06 |
| US-06 ลองซ้ำ 3 ครั้ง | Should | FR-04 FR-12 | G5 | NFR-03 |
| US-07 เห็นหมวด เจตนา คำตอบ | Must | FR-05 FR-06 | G12 | NFR-08 |
| US-08 สตรีมคำตอบร่าง | Must | FR-04 FR-06 | — | NFR-01 |
| US-09 เรื่องเงิน | Must | FR-05 FR-14 | R1 | NFR-02 |
| US-10 ไม่มั่นใจ | Must | FR-05 FR-14 | R2 | NFR-02 |
| US-11 คำตอบร่างสั้น | Must | FR-05 | R3 G7 | NFR-08 |
| US-12 ใช้ไม่ได้ + ลำดับ | Must | FR-05 | R4 G7 | NFR-08 |
| US-13 เห็นเฉพาะทีมตัวเอง | Must | FR-01 FR-06 FR-10 | G12 | NFR-05 |
| US-14 แก้ป้าย | Must | FR-07 FR-10 | G8 G12 | NFR-06 |
| US-15 รายงาน + CSV | Must | FR-08 | G9 G10 G11 | NFR-08 |
| US-16 /telemetry | Should | FR-09 FR-10 FR-11 | G12 | NFR-03 NFR-05 |
| US-17 ความเร็วสตรีม | Could | FR-15 | — | NFR-01 |

ทุกเรื่องที่เป็น Must มี Requirement ≥ 1 ข้อ
