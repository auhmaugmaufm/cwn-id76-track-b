# DELIVERY · SupportTriage (แทร็ก B · ข้อ 5) · เลขผู้สอบ 76

> สร้างด้วย `tools/make_delivery.py` จากไฟล์ดิบ (REQUIREMENTS · TEST-PLAN · `test/evidence/tc-run/tc-results-final.json` · BUG-HUNT · `results/**`)

## สรุปผู้บริหาร

- เว็บ SupportTriage (โหมดจำลอง): TC ผ่าน 71/71 (TC-BUG-1 ใช้ผลจากเว็บ BUG_MODE=1)
- โมเดล Qwen/Qwen3-4B-Instruct-2507 + lora (เทรน 2316 วิ): validation macro_f1_category 0.999 เทียบ baseline 0.893 · acc_intent 99.5 เทียบ 80.9
- Serving บน 2× RTX 3090: ความจุ c1=2 · c2=64 · c3=128 · failover=0 (ไม่ผ่านเกณฑ์ error rate)
- ค่าเช่า GPU 0.872 USD (ใบแจ้งหนี้ API ของ Vast)
- Bug hunt (BUG_MODE=1): จับได้ 3/3 (TC ล้ม 6 ข้อ · ผลดิบใน `test/evidence/bughunt/`)

## ตาราง Story → Req → TC → ผล

| Story | ลำดับ | FR | BR | TC (ผ่าน/ทั้งหมด) | ผล |
|---|---|---|---|---|---|
| US-01 วางเป็นชุด 1–30 | Must | FR-02 FR-03 | G1 | 19/19 | ผ่าน |
| US-02 ≤ 500 ตัวอักษร | Must | FR-02 | G2 | 19/19 | ผ่าน |
| US-03 ชุดด่วน ≤ 5 | Must | FR-02 FR-03 | G3 | 19/19 | ผ่าน |
| US-04 ด่วน 4 : 1 | Must | FR-04 | G4 | 7/7 | ผ่าน |
| US-05 คิวเต็ม 429 | Must | FR-02 | G6 | 19/19 | ผ่าน |
| US-06 ลองซ้ำ 3 ครั้ง | Should | FR-04 FR-12 | G5 | 27/27 | ผ่าน |
| US-07 เห็นหมวด เจตนา คำตอบ | Must | FR-05 FR-06 | G12 | 31/31 | ผ่าน |
| US-08 สตรีมคำตอบร่าง | Must | FR-04 FR-06 | — | 31/31 | ผ่าน |
| US-09 เรื่องเงิน | Must | FR-05 FR-14 | R1 | 22/22 | ผ่าน |
| US-10 ไม่มั่นใจ | Must | FR-05 FR-14 | R2 | 22/22 | ผ่าน |
| US-11 คำตอบร่างสั้น | Must | FR-05 | R3 G7 | 21/21 | ผ่าน |
| US-12 ใช้ไม่ได้ + ลำดับ | Must | FR-05 | R4 G7 | 22/22 | ผ่าน |
| US-13 เห็นเฉพาะทีมตัวเอง | Must | FR-01 FR-06 FR-10 | G12 | 32/32 | ผ่าน |
| US-14 แก้ป้าย | Must | FR-07 FR-10 | G8 G12 | 12/12 | ผ่าน |
| US-15 รายงาน + CSV | Must | FR-08 | G9 G10 G11 | 7/7 | ผ่าน |
| US-16 /telemetry | Should | FR-09 FR-10 FR-11 | G12 | 9/9 | ผ่าน |
| US-17 ความเร็วสตรีม | Could | FR-15 | — | 1/1 | ผ่าน |

รายชื่อ TC ต่อ requirement อยู่ใน `test/TEST-PLAN.md` หัวข้อ Traceability · ผลราย TC และ GIF อยู่ใน `test/TEST-REPORT.md`

## ผล Serving (`results/serving/summary.json`)

| config | ความจุ |
|---|---:|
| c1 | 2 |
| c2 | 64 |
| c3 | 128 |
| failover | 0 |

รายละเอียด: `results/serving/SERVING.md` · เทียบโมเดล: `results/train/COMPARE.md` · ค่าใช้จ่าย: `results/cost.md` · แผน vs จริง: `plan/REPORT.md`

## ข้อบกพร่อง / สิ่งที่ยังไม่ผ่าน (รายงานตามจริง)

- ความจุ failover = 0: สตรีมที่กำลังวิ่งบน 8002 ขาดตอนปิด GPU1 ทำให้ error rate ในหน้าต่างวัดเกิน 1% (หลังวินาที 40 ไม่มี error · ดู SERVING.md)
- ความจุ c1 = 2 เพราะตั้ง max-num-seqs 1
- train ใช้ GPU เดียว ไม่ใช่ 2 GPU
- setup ล้มหลายรอบ (brotli · ไม่มี gcc · DataParallel) → เทรนเริ่มใหม่ 4 ครั้ง เสียราว 25 นาที (บันทึกของผู้ควบคุมเซสชัน)
- `fuser` ไม่ฆ่า vLLM EngineCore → load รอบแรกล้ม · แก้แล้วรันใหม่
- `gpu-failover.gif` อัดใหม่หลัง failover run ขณะ 8002 ยัง down ไม่ใช่ระหว่าง 90 วิของการทดสอบ
- `results/serving/summary.json` แปลงเป็น schema ของโจทย์ด้วย `tools/make_schema_files.py` หลังลบเครื่อง (คำนวณจาก `loadgen_raw` เดิม ไม่ได้วัดใหม่ · ความจุเท่าเดิม) · ฉบับก่อนแปลงเก็บเป็น `summary-original.json` · sha256 ของ `summary.json` จึงไม่ตรงกับที่บันทึกใน heartbeat
- `gpu-e2e.gif` เห็นเฉพาะหน้า `/telemetry` ไม่เห็นหน้าส่งรายการและผลราย `request_id`
- GIF ฉาก GPU ตัดให้เหลือ 20 วิ ความเร็วเดิม (`gpu-failover` วินาที 5–25 · อีก 2 ไฟล์วินาที 0–20) · ฉบับเต็มอยู่ในประวัติ git ก่อน commit นี้ · `TC-FR06-1.gif` เติมขอบขาวจากกว้าง 720 เป็น 960 px
- เวลาใน `loadgen_raw` เป็นเลขวินาที epoch ไม่ใช่ข้อความ ISO
- `gpu-load.gif`: ตัวนับของทั้งสอง upstream คงที่ เพราะ loadgen ยิงตรงที่ NGINX ไม่ผ่านเว็บ ตัวนับในหน้า `/telemetry` นับเฉพาะงานของเว็บ
- โหลด c1–c3 ใช้ข้อความจากชุด validation 520 ข้อความ ไม่ใช่ชุดวัดผลลับตาม `ORDER` · failover ใช้ชุดวัดผลลับ
- `build-stamp` บนเครื่องเช่าแสดงรหัส commit เป็น `unknown` (ไม่ได้ส่งค่า commit เข้า container)
- `results/deploy/E2E.md` มี 20 รายการ (โจทย์ให้ 10 รายการแรกของ `ORDER`)
- `COMPARE.md` ไม่มี `id` ของชุดวัดผลลับที่ผิด เพราะดูครบแล้วไม่พบ (โจทย์ขออย่างน้อย 3)
- เพิ่มหลังลบเครื่องจากไฟล์ดิบเดิม: `curves.png` · `nginx*.conf` ใน `results/serving/` (สำเนาจาก `app/ai/serve/`) · จำนวนต่อหมวดใน `DATA-CARD.md` · `DATA-CARD.md` ที่แก้มี sha256 ไม่ตรงกับ heartbeat · ฉบับเดิมอยู่ที่ `DATA-CARD-original.md`
- `train-config.json` คงฉบับที่เขียนบนเครื่องเช่า (sha256 ตรงกับ heartbeat) จึงไม่มีช่อง `gpus` (ใช้ 1 ใบ) และ `selected_checkpoint` (ใช้ adapter ที่ step สุดท้าย · ดู `model-card.json`)
- timelapse ช่วง eval มี 13 เฟรม · val eval รอบหลังรันโดยไม่มี capture (PHASE=serve)
- ไม่มีไฟล์ Billing CSV จากหน้าเว็บ Vast · ใช้ใบแจ้งหนี้จาก API
- รอบ TC แรกมี 10 ข้อล้มจากสคริปต์/แผนทดสอบ (script 9 · plan 1) ไม่ใช่เว็บ
- K7: `nginx_access.log` มี 82 request_id ที่ไม่อยู่ในไฟล์ผล predictions/loadgen (ในนี้ 20 รายการตรงกับตารางใน `results/deploy/E2E.md`) จึงไม่ 1:1 สมบูรณ์ · ฝั่งไฟล์ผลพบใน nginx ครบ
- K12 ใน PLAN.md ไม่มีนิยาม จึงไม่ได้ตรวจ · clone ใหม่จาก tag `hw-final` รุ่นก่อนหน้า → health 200 ใน 32 วิ (จับเวลาบนเครื่องผู้สอบ · `selfcheck.py` ไม่ได้ตรวจข้อนี้)

## ข้อสรุปตาม Exit Criteria (TEST-PLAN ข้อ 5)

| เกณฑ์ | ผล | ผ่าน |
|---|---|---|
| 1. TC ผ่าน ≥ 95% ของชุด mock (ไม่รวม TC-ML-2) | 70/70 = 100.0% | PASS |
| 2. TC ระดับ Must ผ่าน 100% | 60/60 | PASS |
| 3. บั๊ก High/Critical ค้าง = 0 | TC ที่ไม่ผ่านในรอบสุดท้าย: ไม่มี | PASS |
| 4. ค่าขอบ R1–R4 · G1–G12 ผ่าน 100% และ 30 ข้อความจบใน 60 วิ | 59/59 | PASS |
| 5. ทุก FR/G/R มี TC ที่รันแล้ว | ไม่ครอบคลุม: ไม่มี (31 รายการ) | PASS |

**ข้อสรุป: ส่งมอบได้** ตาม Exit Criteria ทั้ง 5 ข้อ (โหมดจำลอง) · ส่วน Serving บน GPU ตัดสินแยก: c1–c3 มีขั้นที่ผ่าน SLO · กรณี failover ไม่ผ่าน
