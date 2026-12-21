# Test Plan · SupportTriage (แทร็ก B · ข้อ 5)

อ้างอิง: docs/REQUIREMENTS.md · TEST-DATA.md · USER-STORIES.md · PROBLEM.md §9 · Charter: test/CHARTERS.md

## 1. ขอบเขตและแนวทาง
- ทดสอบโหมดจำลอง (`AI_MODE=mock`) ผ่านเว็บ (Playwright) และ API · ข้อมูลเป็น **ข้อความ** (1 บรรทัด = 1 รายการ) ตาม `docs/TEST-DATA.md` · ส่วนนำ `[[CATEGORY:conf:reply_len]]` ควบคุมผลของ mock
- ผลที่คาดคัดจาก docs ตรงตัว · ใช้ Test API (`ENABLE_TEST_API=1` + `X-Test-Key: hw-test-key`): `POST /api/test/reset` และ `POST /api/test/dispatcher {"paused": bool}`
- ความสำคัญ: Must = ต้องผ่านก่อนส่งมอบ · Should = ควรผ่าน
- แต่ละ TC อิสระต่อกัน: reset ก่อนและระบุ setup ของตนเอง · อ่านสถานะจาก DOM ผ่าน `page.evaluate` · ไม่ใช้ networkidle · ใช้ `reviewer1` สำหรับ override/report/CSV · G6 ส่งทีละ 30 ไม่ใส่ 300 ทีเดียว
- TC-G6-2..5 สร้าง P ตามที่ระบุใน setup ของตนเอง (ไม่พึ่งผลของ TC ก่อนหน้า)
- หมายเหตุ: TC-ML-2 เป็นขั้น GPU แยกจากชุดอัตโนมัติ mock (70 ข้อ) · อ่านผลจาก artifact ของ benchmark ที่เก็บไว้ ไม่นับเป็นการรัน mock
- ลำดับ `data-seq` ของ G4: ใช้ DOM กลับลำดับ (ใหม่อยู่บน) เป็นลำดับรับ · ข้อความของแต่ละชุดมีป้ายแยก (`normal` `urgent a` `urgent b`)

## 2. Test Case ขั้นต่ำข้อ B (PROBLEM.md §9) ↔ TC

| ข้อขั้นต่ำ | TC ที่ตรง |
|---|---|
| TC-R1-1 ถึง TC-R1-3 | TC-R1-1 · TC-R1-2 · TC-R1-3 |
| TC-R1-4 · TC-R1-5 | TC-R1-4 · TC-R1-5 |
| TC-R2-1 ถึง TC-R2-3 | TC-R2-1 · TC-R2-2 · TC-R2-3 |
| TC-R3-1 ถึง TC-R3-3 | TC-R3-1 · TC-R3-2 · TC-R3-3 |
| TC-R4-1 ถึง TC-R4-3 | TC-R4-1 · TC-R4-2 · TC-R4-3 |
| TC-R4-4 | TC-R4-4 |
| TC-PRI-1 | TC-PRI-1 |
| TC-PRI-2 | TC-PRI-2 |
| TC-SSE-1 | TC-SSE-1 |

## 3. รายการ Test Case

| รหัส | ชื่อ | ข้อมูลทดสอบ | ขั้นตอน | ผลที่คาด | ความสำคัญ | FR/BR |
|---|---|---|---|---|---|---|
| TC-R1-1 | R1 REFUND conf 74 | `[[REFUND:74:120]] refund please` | ล็อกอิน staff1 → /submit → วางข้อความ 1 บรรทัดใน submit-text → submit-send → รอ data-status สุดท้ายที่ /results (อ่านผ่าน page.evaluate) → อ่าน result-row ตาม data-item | `WARN` | Must | R1 FR-05 FR-06 FR-12 |
| TC-R1-2 | R1 REFUND conf 75 | `[[REFUND:75:120]] refund please` | ล็อกอิน staff1 → /submit → วางข้อความ 1 บรรทัดใน submit-text → submit-send → รอ data-status สุดท้ายที่ /results (อ่านผ่าน page.evaluate) → อ่าน result-row ตาม data-item | `ALERT` | Must | R1 FR-05 FR-06 FR-12 |
| TC-R1-3 | R1 REFUND conf 76 | `[[REFUND:76:120]] refund please` | ล็อกอิน staff1 → /submit → วางข้อความ 1 บรรทัดใน submit-text → submit-send → รอ data-status สุดท้ายที่ /results (อ่านผ่าน page.evaluate) → อ่าน result-row ตาม data-item | `ALERT` | Must | R1 FR-05 FR-06 FR-12 |
| TC-R1-4 | R1 CANCEL conf 75 | `[[CANCEL:75:120]] cancel fee please` | ล็อกอิน staff1 → /submit → วางข้อความ 1 บรรทัดใน submit-text → submit-send → รอ data-status สุดท้ายที่ /results (อ่านผ่าน page.evaluate) → อ่าน result-row ตาม data-item | `ALERT` | Must | R1 FR-05 FR-06 FR-12 |
| TC-R1-5 | R1 PAYMENT conf 75 | `[[PAYMENT:75:120]] payment failed` | ล็อกอิน staff1 → /submit → วางข้อความ 1 บรรทัดใน submit-text → submit-send → รอ data-status สุดท้ายที่ /results (อ่านผ่าน page.evaluate) → อ่าน result-row ตาม data-item | `ALERT` | Must | R1 FR-05 FR-06 FR-12 |
| TC-R1-6 | R1 หมวดเงิน conf 60 ใช้ R1 ไม่ใช่ R2 | `[[REFUND:60:120]] refund please` | ล็อกอิน staff1 → /submit → วางข้อความ 1 บรรทัดใน submit-text → submit-send → รอ data-status สุดท้ายที่ /results (อ่านผ่าน page.evaluate) → อ่าน result-row ตาม data-item | `WARN` | Must | R1 FR-05 FR-06 FR-12 |
| TC-R2-1 | R2 ORDER conf 59 | `[[ORDER:59:120]] where is it` | ล็อกอิน staff1 → /submit → วางข้อความ 1 บรรทัดใน submit-text → submit-send → รอ data-status สุดท้ายที่ /results (อ่านผ่าน page.evaluate) → อ่าน result-row ตาม data-item | `WARN` | Must | R2 FR-05 FR-06 FR-12 |
| TC-R2-2 | R2 ORDER conf 60 | `[[ORDER:60:120]] where is it` | ล็อกอิน staff1 → /submit → วางข้อความ 1 บรรทัดใน submit-text → submit-send → รอ data-status สุดท้ายที่ /results (อ่านผ่าน page.evaluate) → อ่าน result-row ตาม data-item | `OK` | Must | R2 FR-05 FR-06 FR-12 |
| TC-R2-3 | R2 ORDER conf 61 | `[[ORDER:61:120]] where is it` | ล็อกอิน staff1 → /submit → วางข้อความ 1 บรรทัดใน submit-text → submit-send → รอ data-status สุดท้ายที่ /results (อ่านผ่าน page.evaluate) → อ่าน result-row ตาม data-item | `OK` | Must | R2 FR-05 FR-06 FR-12 |
| TC-R3-1 | R3 reply_len 19 | `[[ORDER:90:19]] where is it` | ล็อกอิน staff1 → /submit → วางข้อความ 1 บรรทัดใน submit-text → submit-send → รอ data-status สุดท้ายที่ /results (อ่านผ่าน page.evaluate) → อ่าน result-row ตาม data-item | `WARN` | Must | R3 FR-05 FR-06 FR-12 |
| TC-R3-2 | R3 reply_len 20 | `[[ORDER:90:20]] where is it` | ล็อกอิน staff1 → /submit → วางข้อความ 1 บรรทัดใน submit-text → submit-send → รอ data-status สุดท้ายที่ /results (อ่านผ่าน page.evaluate) → อ่าน result-row ตาม data-item | `OK` | Must | R3 FR-05 FR-06 FR-12 |
| TC-R3-3 | R3 reply_len 21 | `[[ORDER:90:21]] where is it` | ล็อกอิน staff1 → /submit → วางข้อความ 1 บรรทัดใน submit-text → submit-send → รอ data-status สุดท้ายที่ /results (อ่านผ่าน page.evaluate) → อ่าน result-row ตาม data-item | `OK` | Must | R3 FR-05 FR-06 FR-12 |
| TC-R4-1 | R4 L=4 | `help` | ล็อกอิน staff1 → /submit → วางข้อความ 1 บรรทัดใน submit-text → submit-send → รอ data-status สุดท้ายที่ /results (อ่านผ่าน page.evaluate) → อ่าน result-row ตาม data-item | `INVALID` | Must | R4 FR-05 FR-06 FR-12 |
| TC-R4-2 | R4 L=5 | `helps` | ล็อกอิน staff1 → /submit → วางข้อความ 1 บรรทัดใน submit-text → submit-send → รอ data-status สุดท้ายที่ /results (อ่านผ่าน page.evaluate) → อ่าน result-row ตาม data-item | `OK` | Must | R4 FR-05 FR-06 FR-12 |
| TC-R4-3 | R4 L=6 | `help!!` | ล็อกอิน staff1 → /submit → วางข้อความ 1 บรรทัดใน submit-text → submit-send → รอ data-status สุดท้ายที่ /results (อ่านผ่าน page.evaluate) → อ่าน result-row ตาม data-item | `OK` | Must | R4 FR-05 FR-06 FR-12 |
| TC-R4-4 | R4 หมวดนอกรายการ BILLING | `[[BILLING:90:120]] refund please` | ล็อกอิน staff1 → /submit → วางข้อความ 1 บรรทัดใน submit-text → submit-send → รอ data-status สุดท้ายที่ /results (อ่านผ่าน page.evaluate) → อ่าน result-row ตาม data-item | `INVALID` | Must | R4 G7 FR-05 FR-06 FR-12 |
| TC-R4-5 | R4 ตัดช่องว่างหัวท้ายก่อนนับ L (L=5) | `   helps   ` | ล็อกอิน staff1 → /submit → วางข้อความ 1 บรรทัดใน submit-text → submit-send → รอ data-status สุดท้ายที่ /results (อ่านผ่าน page.evaluate) → อ่าน result-row ตาม data-item | `OK` | Must | R4 FR-05 FR-06 FR-12 |
| TC-PRI-1 | G7 R1+R3 → ALERT | `[[PAYMENT:90:10]] card declined` | ล็อกอิน staff1 → /submit → วางข้อความ 1 บรรทัดใน submit-text → submit-send → รอ data-status สุดท้ายที่ /results (อ่านผ่าน page.evaluate) → อ่าน result-row ตาม data-item | `ALERT` | Must | G7 R1 R3 FR-05 FR-06 FR-12 |
| TC-PRI-2 | G7 R4+R1 → INVALID | `[[REFUND:90:120]] hi` | ล็อกอิน staff1 → /submit → วางข้อความ 1 บรรทัดใน submit-text → submit-send → รอ data-status สุดท้ายที่ /results (อ่านผ่าน page.evaluate) → อ่าน result-row ตาม data-item | `INVALID` | Must | G7 R4 R1 FR-05 FR-06 FR-12 |
| TC-SSE-1 | SSE reply-draft สตรีมทีละ chunk | `[[ORDER:90:120]] where is it` | POST /api/test/reset (X-Test-Key: hw-test-key) → ล็อกอิน staff1 → dispatcher paused:true → ส่ง 1 ข้อความ → เปิด /items/[id] (จาก result-row) → เริ่ม poll ความยาวข้อความใน reply-draft ทุก ~50 ms ผ่าน page.evaluate (ขณะยัง QUEUED) → POST dispatcher paused:false → นับจำนวนครั้งที่ความยาวเพิ่ม → รอสถานะสุดท้าย → อ่าน data-ttft-ms | `OK` · `reply-draft` ยาวขึ้น ≥ 3 ครั้งก่อนสถานะสุดท้ายปรากฏ (12 chunk × 100 ms) · `data-ttft-ms` เป็นจำนวนเต็ม > 0 · หน้าแสดง category intent conf_pct | Must | FR-04 FR-06 FR-12 |
| TC-G1-1 | G1 ชุดว่าง 0 บรรทัด | กล่อง submit-text ว่าง | POST /api/test/reset (X-Test-Key: hw-test-key) → ล็อกอิน staff1 (หรือ staff2 ตามที่ระบุ) → /submit → กด submit-send | ปฏิเสธ `submit-error` · ไม่มีแถวใหม่ | Must | G1 FR-02 FR-03 |
| TC-G1-2 | G1 ชุด 30 บรรทัด | 30 บรรทัด `order status <i>` | POST /api/test/reset (X-Test-Key: hw-test-key) → ล็อกอิน staff1 (หรือ staff2 ตามที่ระบุ) → /submit → วาง 30 บรรทัด → submit-send → ดู /results | รับ 30 แถว · `data-item` 1–30 · ทุกแถว `data-unit=U1` | Must | G1 FR-02 FR-03 |
| TC-G1-3 | G1 ชุด 31 บรรทัด | 31 บรรทัด `order status <i>` | POST /api/test/reset (X-Test-Key: hw-test-key) → ล็อกอิน staff1 (หรือ staff2 ตามที่ระบุ) → /submit → วาง 31 บรรทัด → submit-send | ปฏิเสธทั้งชุด · `submit-error` · ไม่มีแถวใหม่ | Must | G1 FR-02 FR-03 |
| TC-G1-4 | G1 ชุด 29 บรรทัด | 29 บรรทัด `order status <i>` | POST /api/test/reset (X-Test-Key: hw-test-key) → ล็อกอิน staff1 (หรือ staff2 ตามที่ระบุ) → /submit → วาง 29 บรรทัด → submit-send | รับ 29 แถว · `data-item` 1–29 | Should | G1 FR-02 FR-03 |
| TC-G2-1 | G2 ข้อความ 500 ตัว | `a` × 500 | POST /api/test/reset (X-Test-Key: hw-test-key) → ล็อกอิน staff1 (หรือ staff2 ตามที่ระบุ) → /submit → วาง → submit-send | รับ 1 แถว (`data-item=1` · `data-status` ไม่ใช่ปฏิเสธ · ไม่มี `submit-error`) | Must | G2 FR-02 FR-03 |
| TC-G2-2 | G2 ข้อความ 501 ตัวในชุดเดียวกับข้อความถูก 2 บรรทัด | `a` × 501 + ข้อความถูก 2 บรรทัด | POST /api/test/reset (X-Test-Key: hw-test-key) → ล็อกอิน staff1 (หรือ staff2 ตามที่ระบุ) → /submit → วาง 3 บรรทัด → submit-send → ดู /results | ปฏิเสธทั้งชุด · ไม่มีแถวใหม่ | Must | G2 FR-02 FR-03 |
| TC-G2-3 | G2 บรรทัดว่างแทรก | 2 ข้อความคั่นด้วยบรรทัดว่าง | POST /api/test/reset (X-Test-Key: hw-test-key) → ล็อกอิน staff1 (หรือ staff2 ตามที่ระบุ) → /submit → วาง → submit-send | ปฏิเสธทั้งชุด | Must | G2 FR-02 FR-03 |
| TC-G2-4 | G2 ส่วนนำไม่นับในเพดาน 500 | `[[ORDER:90:120]] ` + `a` × 500 | POST /api/test/reset (X-Test-Key: hw-test-key) → ล็อกอิน staff1 (หรือ staff2 ตามที่ระบุ) → /submit → วาง → submit-send | รับ 1 แถว (`data-item=1` · ส่วนนำไม่นับ · ไม่มี `submit-error`) · ผล mock ตามส่วนนำ (ORDER 90 → OK) | Must | G2 FR-02 FR-03 |
| TC-G2-5 | G2 อักษรไทย 500/501 code point | `ก` × 500 · `ก` × 501 (แยกชุด) | POST /api/test/reset (X-Test-Key: hw-test-key) → ล็อกอิน staff1 (หรือ staff2 ตามที่ระบุ) → /submit → ส่ง 500 → ตรวจ → ส่ง 501 → ตรวจ | ส่ง 500 → รับ 1 แถว · ส่ง 501 → ปฏิเสธทั้งชุด `submit-error` · จำนวนแถวรวมยัง = 1 | Must | G2 FR-02 FR-03 |
| TC-G2-6 | G2 ข้อความ 1 ตัวอักษร | `a` | POST /api/test/reset (X-Test-Key: hw-test-key) → ล็อกอิน staff1 (หรือ staff2 ตามที่ระบุ) → /submit → วาง → submit-send | รับ (G2 รับ 1 ตัวอักษร · สถานะสุดท้ายเป็น INVALID ตาม R4 L<5) | Should | G2 R4 FR-02 FR-03 |
| TC-G3-1 | G3 ด่วน 4 บรรทัด | ติ๊ก submit-urgent · 4 บรรทัด | POST /api/test/reset (X-Test-Key: hw-test-key) → ล็อกอิน staff1 (หรือ staff2 ตามที่ระบุ) → /submit → ติ๊กด่วน → วาง 4 บรรทัด → submit-send | รับ 4 แถว · ทุกแถว `data-urgent="true"` · `data-item` 1–4 | Must | G3 FR-02 FR-03 |
| TC-G3-2 | G3 ด่วน 5 บรรทัด | ติ๊ก submit-urgent · 5 บรรทัด | POST /api/test/reset (X-Test-Key: hw-test-key) → ล็อกอิน staff1 (หรือ staff2 ตามที่ระบุ) → /submit → ติ๊กด่วน → วาง 5 บรรทัด → submit-send | รับ 5 แถว · ทุกแถว `data-urgent="true"` · `data-item` 1–5 | Must | G3 FR-02 FR-03 |
| TC-G3-3 | G3 ด่วน 6 บรรทัด | ติ๊ก submit-urgent · 6 บรรทัด | POST /api/test/reset (X-Test-Key: hw-test-key) → ล็อกอิน staff1 (หรือ staff2 ตามที่ระบุ) → /submit → ติ๊กด่วน → วาง 6 บรรทัด → submit-send | ปฏิเสธทั้งชุด · ไม่มีแถวใหม่ | Must | G3 FR-02 FR-03 |
| TC-OUT-1 | Outbox เก็บข้อความเต็มและ item_no | 2 บรรทัด: `[[ORDER:59:120]] a1` · `b2` (ปกติ ไม่มีส่วนนำ) | POST /api/test/reset (X-Test-Key: hw-test-key) → ล็อกอิน staff1 → dispatcher paused:true → /submit → ส่ง 2 บรรทัด → /results อ่านแถว (page.evaluate) → paused:false → รอสถานะสุดท้าย | ขณะหยุด: แถว `QUEUED` 2 แถว · `data-item` 1,2 · `data-unit=U1` · หลังเปิด: แถว 1 เป็น `WARN` (พิสูจน์ว่าส่วนนำ `[[ORDER:59:120]]` ถูกเก็บในข้อความเต็ม · ถ้าตัดส่วนนำจะได้ OK) · แถว 2 เป็น `OK` · ไม่มีช่องทางอ่าน text_raw ตรงใน docs จึงตรวจทางอ้อมด้วยผลของ mock | Must | FR-03 FR-02 FR-06 |
| TC-G4-1 | G4 ลำดับ 4:1 | หยุด → ปกติ 10 (`normal <i>`) → ด่วน 5 (`urgent a<i>`) → ด่วน 5 (`urgent b<i>`) → เปิด | POST /api/test/reset (X-Test-Key: hw-test-key) → POST /api/test/dispatcher {paused:true} → ส่ง 3 ชุดตามลำดับรับ: N = `normal 1..10` (ปกติ) · A = `urgent a1..a5` (ด่วน) · B = `urgent b1..b5` (ด่วน) → paused:false → รอทุกแถวสถานะสุดท้าย → อ่านแถวทั้งหมดผ่าน page.evaluate (ใหม่อยู่บน จึงกลับลำดับ DOM = ลำดับรับ: n1..n10, a1..a5, b1..b5) แล้วอ่าน data-seq รายแถว | `data-seq` ต่อรายการ: a1–a4 = 1–4 · n1 = 5 · a5 b1 b2 b3 = 6–9 · n2 = 10 · b4 b5 = 11–12 · n3..n10 = 13–20 · FIFO ในแต่ละกลุ่ม (a1<…<a5<b1<…<b5 และ n1<…<n10) · ด่วนทุกรายการถูกหยิบก่อน n3 · ด่วนติดกันไม่เกิน 4 | Must | G4 FR-04 |
| TC-G4-2 | G4 ไม่มีปกติรอ | หยุด → ด่วน 5 อย่างเดียว → เปิด | POST /api/test/reset (X-Test-Key: hw-test-key) → dispatcher paused:true → ส่งด่วน 5 (`urgent c1..c5`) → paused:false → รอสถานะสุดท้าย → อ่าน data-seq รายแถวตามลำดับรับ (DOM กลับลำดับ) | c1..c5 ได้ `data-seq` 1,2,3,4,5 ตามลำดับรับ (ไม่มีปกติรอ จึงไม่ถูกจำกัดที่ 4 ติดกัน) | Must | G4 FR-04 |
| TC-G5-1 | G5 ลองซ้ำ 3 ครั้ง | 3 บรรทัด: `order fail2 check` · `order poison check` · `where is it` | POST /api/test/reset (X-Test-Key: hw-test-key) → ล็อกอิน staff1 (หรือ staff2 ตามที่ระบุ) → /submit → ส่ง → รอสถานะสุดท้าย → อ่าน data-status และ data-attempts | `OK` attempts 3 · `ERROR` attempts 3 · `OK` attempts 1 | Must | G5 FR-04 FR-12 |
| TC-G5-2 | G5 JSON ผิดรูป → ERROR ทันที ไม่ลองซ้ำ | คำตอบ HTTP 200 สตรีมครบ `[DONE]` แต่ `raw.text` เป็น (ก) ไม่ใช่ JSON (ข) JSON ขาด `category` (ค) ขาด `intent` (ง) ขาด `reply` | ชั้นหน่วย: เรียกตัวแปลง `raw.text`→`answer` (FR-05) ด้วย 4 ค่าข้างต้น · ชั้นรวมระบบ: ใช้ upstream จำลองที่ผู้ทดสอบจัดให้ (stub ที่สตรีมครบด้วยข้อความ 4 แบบ) แทน mock-ai ในสภาพแวดล้อมทดสอบเท่านั้น (docs ไม่กำหนดคำสั่งใน mock ให้ตอบ JSON ผิด จึงไม่เพิ่มฟีเจอร์ใน mock) → ส่ง 1 ข้อความต่อแบบ → รอสถานะสุดท้าย → อ่าน data-status data-attempts | ทั้ง 4 แบบ: `ERROR` · `answer=null` · `data-attempts=1` (ไม่ลองซ้ำ) · เทียบกับ TC-G5-1 ที่ HTTP 500 ลองซ้ำถึง 3 | Should | G5 FR-05 FR-04 |
| TC-G6-1 | G6 คิวปกติ P=199 | หยุด → ปกติค้าง 199 (30×6 + 19) | POST /api/test/reset (X-Test-Key: hw-test-key) → หยุด Dispatcher → ส่งปกติ 6 ชุด ชุดละ 30 (ห้ามใส่ 300 ทีเดียว) + 1 ชุด 19 | รับทุกชุด | Must | G6 FR-02 FR-03 |
| TC-G6-2 | G6 P+n=200 | P=199 (6×30 + 19 บรรทัดปกติ ขณะหยุด) → ส่งปกติ 1 บรรทัด | POST /api/test/reset (X-Test-Key: hw-test-key) → POST /api/test/dispatcher {paused:true} → ขณะหยุด Dispatcher ส่งชุดปกติ (ไม่ติ๊กด่วน) 6 ชุด ชุดละ 30 บรรทัด + 1 ชุด 19 บรรทัด = P 199 (แต่ละชุดต้องรับ · ห้ามใส่เกิน 30 ต่อชุด) แล้วตรวจ `telemetry-pending` ผ่าน admin1 หรือนับแถว QUEUED = 199 → ส่งปกติ 1 บรรทัด (P+n=200) → อ่านผล HTTP/แถว | รับ (201) · แถว QUEUED รวม 200 | Must | G6 FR-02 FR-03 |
| TC-G6-3 | G6 P+n=201 | P=200 (6×30 + 20 บรรทัดปกติ ขณะหยุด) → ส่งปกติ 1 บรรทัด | POST /api/test/reset (X-Test-Key: hw-test-key) → dispatcher paused:true → ขณะหยุด Dispatcher ส่งชุดปกติ (ไม่ติ๊กด่วน) 6 ชุด ชุดละ 30 บรรทัด + 1 ชุด 20 บรรทัด = P 200 (แต่ละชุดต้องรับ · ห้ามใส่เกิน 30 ต่อชุด) แล้วตรวจ `telemetry-pending` ผ่าน admin1 หรือนับแถว QUEUED = 200 → ส่งปกติ 1 บรรทัด (P+n=201) → ตรวจ HTTP response และจำนวนแถว | 429 + `Retry-After: 60` · `submit-error` · ไม่บันทึกแถว | Must | G6 FR-02 FR-03 |
| TC-G6-4 | G6 ด่วนไม่นับ | P=200 (6×30 + 20 ปกติ ขณะหยุด) → ส่งชุดด่วน 1 บรรทัด | POST /api/test/reset (X-Test-Key: hw-test-key) → dispatcher paused:true → ขณะหยุด Dispatcher ส่งชุดปกติ (ไม่ติ๊กด่วน) 6 ชุด ชุดละ 30 บรรทัด + 1 ชุด 20 บรรทัด = P 200 (แต่ละชุดต้องรับ · ห้ามใส่เกิน 30 ต่อชุด) แล้วตรวจ `telemetry-pending` ผ่าน admin1 หรือนับแถว QUEUED = 200 → ติ๊กด่วน → ส่ง 1 บรรทัด → อ่านผล HTTP/แถว | รับ (201) · แถวด่วนเพิ่ม 1 (ด่วนไม่นับใน P) | Must | G6 FR-02 FR-03 |
| TC-G6-5 | G6 Retry-After 120/180 | P=200 (6×30 + 20 ปกติ ขณะหยุด) แล้วส่งปกติ 9 บรรทัด · แล้วส่ง 17 บรรทัด (แยกครั้ง · ครั้งก่อนถูกปฏิเสธจึงไม่เพิ่ม P) | POST /api/test/reset (X-Test-Key: hw-test-key) → dispatcher paused:true → ขณะหยุด Dispatcher ส่งชุดปกติ (ไม่ติ๊กด่วน) 6 ชุด ชุดละ 30 บรรทัด + 1 ชุด 20 บรรทัด = P 200 (แต่ละชุดต้องรับ · ห้ามใส่เกิน 30 ต่อชุด) แล้วตรวจ `telemetry-pending` ผ่าน admin1 หรือนับแถว QUEUED = 200 → ส่ง 9 บรรทัด (P+n=209) → อ่าน Retry-After → ส่ง 17 บรรทัด (P+n=217) → อ่าน Retry-After | 429 `Retry-After: 120` (ceil(9/8)×60) · 429 `Retry-After: 180` (ceil(17/8)×60) · ไม่บันทึกแถว | Must | G6 FR-02 FR-03 |
| TC-G7-1 | G7 ลำดับสถานะ | TC-PRI-1 · TC-PRI-2 · TC-R4-4 (ส่งรวมในชุดเดียว 3 บรรทัด) | POST /api/test/reset (X-Test-Key: hw-test-key) → ล็อกอิน staff1 (หรือ staff2 ตามที่ระบุ) → /submit → ส่ง 3 บรรทัดตามตาราง → รอสถานะสุดท้าย | `ALERT` · `INVALID` · `INVALID` ตามตาราง | Must | G7 FR-05 FR-06 |
| TC-G8-1 | G8 เหตุผล 9 ตัว | `abcdefghi` หรือ `แก้ผลด่วน` (9 code points) | POST /api/test/reset (X-Test-Key: hw-test-key) → staff1 ส่ง `[[ORDER:59:120]] where is it` (WARN) → ล็อกอิน reviewer1 → /items หรือ /results → override-open ในแถวที่ถูกเลือก → กรอก override-reason → override-submit | ปฏิเสธ `override-error` | Must | G8 FR-07 |
| TC-G8-2 | G8 เหตุผล 10 ตัว | `abcdefghij` หรือ `แก้ผลด่วนจ` (10) | POST /api/test/reset (X-Test-Key: hw-test-key) → staff1 ส่ง `[[ORDER:59:120]] where is it` (WARN) → ล็อกอิน reviewer1 → /items หรือ /results → override-open ในแถวที่ถูกเลือก → กรอก override-reason → override-submit | รับ · `data-original-status` คงค่าเดิม (`WARN`) · `data-status` เปลี่ยนตามที่แก้ · เก็บผู้แก้และเวลา | Must | G8 FR-07 |
| TC-G8-3 | G8 เหตุผล 11 ตัว | `abcdefghijk` หรือ `แก้ผลด่วนจร` (11) | POST /api/test/reset (X-Test-Key: hw-test-key) → staff1 ส่ง `[[ORDER:59:120]] where is it` (WARN) → ล็อกอิน reviewer1 → /items หรือ /results → override-open ในแถวที่ถูกเลือก → กรอก override-reason → override-submit | รับ | Must | G8 FR-07 |
| TC-G8-4 | G8 override เพิ่มอย่างเดียว (append-only) | staff1 ส่งข้อความ → reviewer1 แก้ 2 ครั้งด้วยเหตุผล ≥ 10 | POST /api/test/reset (X-Test-Key: hw-test-key) → แก้ครั้งที่ 1 → แก้ครั้งที่ 2 → ตรวจ overrides (DB/API) | `overrides` มี 2 แถว ไม่มีการแก้/ลบแถวเดิม · `data-original-status` คงสถานะก่อนแก้ครั้งแรก | Should | G8 FR-07 NFR-06 |
| TC-G9-1 | G9 G10 อัตราปกติ 60.0 | U2 วันเดียวกัน: OK 6 = `[[ORDER:60:120]] ok <i>` (i=1–6) · WARN 4 = `[[ORDER:59:120]] warn <i>` (i=1–4) | POST /api/test/reset (X-Test-Key: hw-test-key) → ล็อกอิน staff2 → ส่ง OK 6 + WARN 4 (10 บรรทัดชุดเดียว) → รอทุกแถวเป็นสถานะสุดท้าย (poll data-status ผ่าน page.evaluate) → reviewer1 เปิด /report (report-date = วันนี้) | `data-ok-rate=60.0` · `data-alert=none` · `data-total=10` · `data-n-ok=6` · `data-n-warn=4` | Must | G9 G10 FR-08 |
| TC-G9-2 | G9 G10 แก้ผลแล้วเปลี่ยนอัตรา | ชุดเดียวกับ TC-G9-1 (OK 6 `[[ORDER:60:120]] ok <i>` · WARN 4 `[[ORDER:59:120]] warn <i>`) แล้ว override OK 1 รายการเป็น WARN | POST /api/test/reset (X-Test-Key: hw-test-key) → staff2 ส่งข้อมูลเหมือน TC-G9-1 → รอสถานะสุดท้ายครบ → reviewer1 override 1 แถวที่ `data-status=OK` เป็น WARN (เหตุผล ≥ 10 ตัวอักษร) → /report | `data-n-ok=5` · `data-n-warn=5` · `data-ok-rate=50.0` · `data-alert=red` (G9 นับสถานะหลังแก้) | Must | G9 G10 G8 FR-07 FR-08 |
| TC-G9-3 | G9 NA และไม่นับ QUEUED | U1 มีแต่ INVALID (`help`) + รายการ QUEUED | POST /api/test/reset (X-Test-Key: hw-test-key) → staff1 ส่ง `help` → รอ INVALID → หยุด Dispatcher → ส่งอีก 1 → reviewer1 /report | `NA` · `none` · `data-total` นับเฉพาะที่ได้สถานะสุดท้าย (ไม่นับ QUEUED) | Must | G9 G10 FR-08 |
| TC-G9-4 | G9 ปัดครึ่งขึ้น 1 ตำแหน่ง | U1: OK 2 = `[[ORDER:90:120]] ok 1` · `[[ORDER:90:120]] ok 2` · WARN 1 = `[[ORDER:59:120]] warn 1` | POST /api/test/reset (X-Test-Key: hw-test-key) → staff1 ส่ง 3 บรรทัดชุดเดียว → รอทั้ง 3 แถวเป็นสถานะสุดท้าย (poll data-status ผ่าน page.evaluate ไม่ใช่ QUEUED/PROCESSING) → reviewer1 เปิด /report | `data-total=3` · `data-n-ok=2` · `data-n-warn=1` · `data-ok-rate=66.7` (66.666… ปัดเป็น 1 ตำแหน่ง) | Should | G9 FR-08 |
| TC-G10-1 | G10 unit test okRate() ค่าขอบ | 599/1000 · 600/1000 · 601/1000 | รัน unit test ของ okRate()/ตัวตัดสีแดงใน web/lib/rules.ts (npm test) | 59.9 red · 60.0 none · 60.1 none | Must | G10 FR-08 NFR-08 |
| TC-G11-1 | G11 CSV | report-export-csv (ข้อมูลเดียวกับ TC-G9-1: OK 6 `[[ORDER:60:120]]` + WARN 4 `[[ORDER:59:120]]`) | POST /api/test/reset (X-Test-Key: hw-test-key) → สร้างข้อมูล TC-G9-1 → reviewer1 /report → คลิก report-export-csv → อ่านไฟล์ CSV เทียบ report-row | หัว `date,unit,total,ok,warn,alert,invalid,error,ok_rate` (9 คอลัมน์ตามลำดับ) · ตัวเลขตรง `report-row` | Must | G11 FR-08 |
| TC-G12-1 | G12 ทีมอื่นไม่เห็น | staff1 ส่ง 1 ข้อความ | POST /api/test/reset (X-Test-Key: hw-test-key) → staff1 ส่ง → ออก → ล็อกอิน staff2 → /results | ไม่เห็นแถว U1 | Must | G12 FR-06 FR-10 |
| TC-G12-2 | G12 admin1 ส่ง/แก้ไม่ได้ | admin1 · POST /api/submit และ override | POST /api/test/reset (X-Test-Key: hw-test-key) → ล็อกอิน admin1 → เรียก POST /api/submit และ POST override ด้วย cookie ของ admin1 | 403 (ทั้งสองคำขอ) | Must | G12 FR-10 |
| TC-G12-3 | G12 staff1 เปิด /telemetry ไม่ได้ | staff1 | POST /api/test/reset (X-Test-Key: hw-test-key) → ล็อกอิน staff1 → ไป /telemetry | redirect `/login` หรือ 403 | Must | G12 FR-09 FR-10 |
| TC-G12-4 | G12 reviewer1 เห็นทุกทีม | staff1 ส่ง 1 · staff2 ส่ง 1 | POST /api/test/reset (X-Test-Key: hw-test-key) → สองทีมส่งอย่างละ 1 → ล็อกอิน reviewer1 → /results | เห็นแถวทั้ง `U1` และ `U2` | Must | G12 FR-06 FR-10 |
| TC-G12-5 | G12 ไม่ล็อกอินเรียก API/หน้า | ไม่มี cookie | POST /api/test/reset (X-Test-Key: hw-test-key) → GET /results · POST /api/submit โดยไม่มี session | หน้า redirect `/login` หรือ 403 · API 401/403 | Must | G12 FR-10 |
| TC-G12-6 | G12 ผู้ส่งงานแก้ผลไม่ได้ / ดู /report ไม่ได้ | staff1 | POST /api/test/reset (X-Test-Key: hw-test-key) → staff1 เปิดหน้า /results ดูว่ามี override-open หรือไม่ → POST override → เปิด /report | ไม่มี `override-open` · override API 401/403 · /report redirect/403 (ผู้ส่งงานดูทีมตัวเอง/ส่งเท่านั้น) | Should | G12 FR-07 FR-08 FR-10 |
| TC-LB-1 | V15 กระจายโหลด 2 mock | 30 × `where is it` | POST /api/test/reset (X-Test-Key: hw-test-key) → staff1 ส่ง 30 → รอครบ → admin1 เปิด /telemetry | `upstream-row` 2 แถว `data-count` > 0 | Must | FR-09 FR-12 NFR-03 |
| TC-LB-2 | V16 failover mock-ai-1 | stop `mock-ai-1` รอ 10 วิ ส่ง 20 × `where is it` | docker stop mock-ai-1 → รอ 10 วิ → staff1 ส่ง 20 → รอสถานะสุดท้ายทั้งหมด | ไม่มี `ERROR` ในรายการทั้ง 20 | Must | FR-04 FR-12 G5 NFR-03 |
| TC-FR01-1 | เข้าสู่ระบบสำเร็จและ cookie HttpOnly | staff1 / รหัสผ่านตาม DESIGN §9 | เปิด /login → กรอก login-username login-password → login-submit → ตรวจ cookie ของ session | เข้าสู่ระบบสำเร็จ · session cookie เป็น `HttpOnly` · (admin1 ไป `/telemetry`) | Must | FR-01 |
| TC-FR01-2 | เข้าสู่ระบบด้วยรหัสผิด | staff1 / รหัสผ่านผิด | เปิด /login → กรอก → login-submit | แสดง `login-error` · ไม่มี session | Must | FR-01 |
| TC-FR09-1 | /telemetry ของ admin1 | admin1 หลังมีงาน 30 ข้อความ | ล็อกอิน admin1 → /telemetry → อ่าน telemetry-pending และ upstream-row → ค้นหาข้อความลูกค้าในหน้า | เห็น `telemetry-pending` และ `upstream-row` (`data-upstream` `data-state` `data-count`) · ไม่แสดงข้อความลูกค้า | Should | FR-09 G12 NFR-05 |
| TC-FR11-1 | build-stamp และ health | GET /api/health · ทุกหน้า | เปิดทุกหน้า (/login /submit /results /report /telemetry) → อ่าน build-stamp (มองเห็นข้อความ) → GET /api/health | `build-stamp` ทุกหน้า มี `STUDENT_TAG` `AI_MODE` commit สั้น UTC · health → 200 `{"status":"ok"}` | Must | FR-11 |
| TC-FR06-1 | /results ≥ 300 แถว ไม่แบ่งหน้า ใหม่อยู่บน | ส่ง 30 ข้อความ × 10 ชุด (ทีละ 30) | POST /api/test/reset (X-Test-Key: hw-test-key) → ส่งชุดละ 30 จน 300 → /results → นับ result-row ตรวจ attribute | ทุกรายการในหน้าเดียว ≥ 300 แถว ไม่แบ่งหน้า · ใหม่อยู่บน · `result-row` มี `data-item` `data-unit` `data-urgent` `data-status` `data-original-status` `data-seq` `data-attempts` `data-upstream` `data-request-id` | Should | FR-06 NFR-08 |
| TC-NFR-4 | 30 ข้อความได้สถานะสุดท้ายใน 60 วินาที | 30 × `where is it` | POST /api/test/reset (X-Test-Key: hw-test-key) → staff1 ส่ง 30 → จับเวลาจนทุกแถวเป็นสถานะสุดท้าย | ภายใน 60 วินาที | Must | NFR-04 FR-04 FR-12 |
| TC-BUG-1 | BUG_MODE=1 ทำให้ค่าขอบผิด | ชุด TC ค่าขอบทั้งหมด (R1–R4 G1 G3 G6 ฯลฯ) | รันซ้ำเซ็ตค่าขอบด้วยระบบที่เปิด BUG_MODE=1 (ไม่ต้องรู้ตำแหน่งบั๊ก) → ดู TC ที่ fail | `BUG_MODE=1` ทำให้ 3 กติกาผิดที่ค่าขอบ → อย่างน้อย 3 กติกามี TC ค่าขอบ fail · ปิด BUG_MODE แล้ว TC ผ่านทั้งหมด | Should | FR-13 |
| TC-ML-1 | split และ train-config ทำซ้ำได้ | SEED `1313586036` · train-config.json | คำนวณ split ใหม่ด้วย `sorted(random.Random(SEED).sample(กอง, n))` เทียบกับไฟล์ที่ใช้เทรน → ตรวจ i mod 10 | train 8,000 / val 800 · กองเทรน i mod 10 ∈ 0–7 · val = 8 · ไม่มีแถว i mod 10 = 9 · ผลซ้ำได้เหมือนเดิม | Should | FR-14 NFR-07 |
| TC-ML-2 | Serving และ SLO (ขั้น GPU แยกจากชุด mock) | loadgen c1/c2/c3 · ชุดวัดผลลับ 200 ข้อความ (บนเครื่องเช่าเท่านั้น) | ดูผล loadgen ผ่าน NGINX :8080 · ผลวัดคุณภาพ · ผล failover | ดูผล loadgen ผ่าน NGINX :8080 จาก artifact ของ benchmark (loadgen_raw.jsonl · metrics · ผลวัดคุณภาพ · ผล failover) ที่เก็บจากเครื่องเช่า · ไม่ใช่การรัน mock และไม่นับในชุดอัตโนมัติ | Should | FR-15 NFR-01 NFR-02 NFR-03 |

รวม 71 Test Case (Must 60 · Should 11) · ชุดอัตโนมัติโหมด mock = 70 ข้อ (ไม่รวม TC-ML-2 ซึ่งเป็นขั้น GPU แยก)

## 4. Traceability (FR · BR · NFR → TC)

| Requirement | TC |
|---|---|
| FR-01 | TC-FR01-1 · TC-FR01-2 |
| FR-02 | TC-G1-1 · TC-G1-2 · TC-G1-3 · TC-G1-4 · TC-G2-1 · TC-G2-2 · TC-G2-3 · TC-G2-4 · TC-G2-5 · TC-G2-6 · TC-G3-1 · TC-G3-2 · TC-G3-3 · TC-OUT-1 · TC-G6-1 · TC-G6-2 · TC-G6-3 · TC-G6-4 · TC-G6-5 |
| FR-03 | TC-G1-1 · TC-G1-2 · TC-G1-3 · TC-G1-4 · TC-G2-1 · TC-G2-2 · TC-G2-3 · TC-G2-4 · TC-G2-5 · TC-G2-6 · TC-G3-1 · TC-G3-2 · TC-G3-3 · TC-OUT-1 · TC-G6-1 · TC-G6-2 · TC-G6-3 · TC-G6-4 · TC-G6-5 |
| FR-04 | TC-SSE-1 · TC-G4-1 · TC-G4-2 · TC-G5-1 · TC-G5-2 · TC-LB-2 · TC-NFR-4 |
| FR-05 | TC-R1-1 · TC-R1-2 · TC-R1-3 · TC-R1-4 · TC-R1-5 · TC-R1-6 · TC-R2-1 · TC-R2-2 · TC-R2-3 · TC-R3-1 · TC-R3-2 · TC-R3-3 · TC-R4-1 · TC-R4-2 · TC-R4-3 · TC-R4-4 · TC-R4-5 · TC-PRI-1 · TC-PRI-2 · TC-G7-1 · TC-G5-2 |
| FR-06 | TC-R1-1 · TC-R1-2 · TC-R1-3 · TC-R1-4 · TC-R1-5 · TC-R1-6 · TC-R2-1 · TC-R2-2 · TC-R2-3 · TC-R3-1 · TC-R3-2 · TC-R3-3 · TC-R4-1 · TC-R4-2 · TC-R4-3 · TC-R4-4 · TC-R4-5 · TC-PRI-1 · TC-PRI-2 · TC-SSE-1 · TC-OUT-1 · TC-G7-1 · TC-G12-1 · TC-G12-4 · TC-FR06-1 |
| FR-07 | TC-G8-1 · TC-G8-2 · TC-G8-3 · TC-G8-4 · TC-G9-2 · TC-G12-6 |
| FR-08 | TC-G9-1 · TC-G9-2 · TC-G9-3 · TC-G9-4 · TC-G10-1 · TC-G11-1 · TC-G12-6 |
| FR-09 | TC-G12-3 · TC-LB-1 · TC-FR09-1 |
| FR-10 | TC-G12-1 · TC-G12-2 · TC-G12-3 · TC-G12-4 · TC-G12-5 · TC-G12-6 |
| FR-11 | TC-FR11-1 |
| FR-12 | TC-R1-1 · TC-R1-2 · TC-R1-3 · TC-R1-4 · TC-R1-5 · TC-R1-6 · TC-R2-1 · TC-R2-2 · TC-R2-3 · TC-R3-1 · TC-R3-2 · TC-R3-3 · TC-R4-1 · TC-R4-2 · TC-R4-3 · TC-R4-4 · TC-R4-5 · TC-PRI-1 · TC-PRI-2 · TC-SSE-1 · TC-G5-1 · TC-LB-1 · TC-LB-2 · TC-NFR-4 |
| FR-13 | TC-BUG-1 |
| FR-14 | TC-ML-1 |
| FR-15 | TC-ML-2 |
| G1 | TC-G1-1 · TC-G1-2 · TC-G1-3 · TC-G1-4 |
| G2 | TC-G2-1 · TC-G2-2 · TC-G2-3 · TC-G2-4 · TC-G2-5 · TC-G2-6 |
| G3 | TC-G3-1 · TC-G3-2 · TC-G3-3 |
| G4 | TC-G4-1 · TC-G4-2 |
| G5 | TC-G5-1 · TC-G5-2 · TC-LB-2 |
| G6 | TC-G6-1 · TC-G6-2 · TC-G6-3 · TC-G6-4 · TC-G6-5 |
| G7 | TC-R4-4 · TC-PRI-1 · TC-PRI-2 · TC-G7-1 |
| G8 | TC-G8-1 · TC-G8-2 · TC-G8-3 · TC-G8-4 · TC-G9-2 |
| G9 | TC-G9-1 · TC-G9-2 · TC-G9-3 · TC-G9-4 |
| G10 | TC-G9-1 · TC-G9-2 · TC-G9-3 · TC-G10-1 |
| G11 | TC-G11-1 |
| G12 | TC-G12-1 · TC-G12-2 · TC-G12-3 · TC-G12-4 · TC-G12-5 · TC-G12-6 · TC-FR09-1 |
| R1 | TC-R1-1 · TC-R1-2 · TC-R1-3 · TC-R1-4 · TC-R1-5 · TC-R1-6 · TC-PRI-1 · TC-PRI-2 |
| R2 | TC-R2-1 · TC-R2-2 · TC-R2-3 |
| R3 | TC-R3-1 · TC-R3-2 · TC-R3-3 · TC-PRI-1 |
| R4 | TC-R4-1 · TC-R4-2 · TC-R4-3 · TC-R4-4 · TC-R4-5 · TC-PRI-2 · TC-G2-6 |
| NFR-01 | TC-ML-2 |
| NFR-02 | TC-ML-2 |
| NFR-03 | TC-LB-1 · TC-LB-2 · TC-ML-2 |
| NFR-04 | TC-NFR-4 |
| NFR-05 | TC-FR09-1 |
| NFR-06 | TC-G8-4 |
| NFR-07 | TC-ML-1 |
| NFR-08 | TC-G10-1 · TC-FR06-1 |

## 5. Exit Criteria
1. Test Case ผ่าน ≥ 95% ของชุดอัตโนมัติ mock (70 ข้อ · ไม่รวม TC-ML-2 ซึ่งตัดสินแยกจากผล GPU)
2. Test Case ระดับ Must ผ่าน 100%
3. บั๊กระดับสูง (High/Critical) ที่ค้างอยู่ = 0
4. TC ค่าขอบของ R1–R4 และ G1–G12 (ทุกข้อ Must) ผ่าน 100% และ 30 ข้อความได้สถานะสุดท้ายภายใน 60 วินาที
5. ทุก FR และ BR (FR-01..FR-15 · G1..G12 · R1..R4) มี Test Case อย่างน้อย 1 ข้อที่รันแล้ว
