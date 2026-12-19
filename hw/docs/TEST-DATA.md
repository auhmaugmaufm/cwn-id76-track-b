# Test Data · SupportTriage (แทร็ก B · ข้อ 5)

ข้อมูลทดสอบแบบกำหนดผลได้สำหรับโหมดจำลอง (`AI_MODE=mock`) ครบทุกค่าขอบของ R1–R4 · G7 · G1–G12

## 1. กติกาข้อความของ mock
- ส่วนนำ `[[<CATEGORY>:<conf_pct>:<reply_len>]]` + ช่องว่าง 1 ตัว + ข้อความ · ไม่มีส่วนนำ = `ORDER` / 90 / 120
- ส่วนนำและช่องว่างที่ตามมาไม่นับใน L และไม่นับในเพดาน 500 ตัวอักษร
- มี `poison` ในข้อความ → 500 ทุกครั้ง · มี `fail2` → 500 ครั้งที่ 1–2 แล้วปกติครั้งที่ 3
- สตรีม reply = `x` × `reply_len` chunk ละ 10 ตัว ห่าง 100 ms

## 2. R1–R4 (ค่าขอบตามตารางโจทย์)

| TC | ข้อความ (1 บรรทัด) | category | conf | reply_len | L | กติกา | สถานะที่คาด |
|---|---|---|---|---|---|---|---|
| TC-R1-1 | `[[REFUND:74:120]] refund please` | REFUND | 74 | 120 | 13 | R1 | `WARN` |
| TC-R1-2 | `[[REFUND:75:120]] refund please` | REFUND | 75 | 120 | 13 | R1 | `ALERT` |
| TC-R1-3 | `[[REFUND:76:120]] refund please` | REFUND | 76 | 120 | 13 | R1 | `ALERT` |
| TC-R1-4 | `[[CANCEL:75:120]] cancel fee please` | CANCEL | 75 | 120 | 17 | R1 | `ALERT` |
| TC-R1-5 | `[[PAYMENT:75:120]] payment failed` | PAYMENT | 75 | 120 | 14 | R1 | `ALERT` |
| TC-R2-1 | `[[ORDER:59:120]] where is it` | ORDER | 59 | 120 | 11 | R2 | `WARN` |
| TC-R2-2 | `[[ORDER:60:120]] where is it` | ORDER | 60 | 120 | 11 | — | `OK` |
| TC-R2-3 | `[[ORDER:61:120]] where is it` | ORDER | 61 | 120 | 11 | — | `OK` |
| TC-R3-1 | `[[ORDER:90:19]] where is it` | ORDER | 90 | 19 | 11 | R3 | `WARN` |
| TC-R3-2 | `[[ORDER:90:20]] where is it` | ORDER | 90 | 20 | 11 | — | `OK` |
| TC-R3-3 | `[[ORDER:90:21]] where is it` | ORDER | 90 | 21 | 11 | — | `OK` |
| TC-R4-1 | `help` | ORDER | 90 | 120 | 4 | R4 | `INVALID` |
| TC-R4-2 | `helps` | ORDER | 90 | 120 | 5 | — | `OK` |
| TC-R4-3 | `help!!` | ORDER | 90 | 120 | 6 | — | `OK` |
| TC-R4-4 | `[[BILLING:90:120]] refund please` | BILLING | 90 | 120 | 13 | R4 (หมวดนอกรายการ) | `INVALID` |
| TC-PRI-1 | `[[PAYMENT:90:10]] card declined` | PAYMENT | 90 | 10 | 13 | R1 ALERT + R3 WARN | `ALERT` |
| TC-PRI-2 | `[[REFUND:90:120]] hi` | REFUND | 90 | 120 | 2 | R4 + R1 | `INVALID` |
| TC-SSE-1 | `[[ORDER:90:120]] where is it` | ORDER | 90 | 120 | 11 | — | `OK` · `reply-draft` ยาวขึ้น ≥ 3 ครั้ง (12 chunk × 100 ms) · `data-ttft-ms` > 0 |
| (เพิ่ม) | `[[REFUND:60:120]] refund please` | REFUND | 60 | 120 | 13 | R1 (หมวดเงินใช้ R1 ไม่ใช่ R2) | `WARN` |
| (เพิ่ม) | `   helps   ` | ORDER | 90 | 120 | 5 (หลัง trim) | — | `OK` |

## 3. กติกากลาง

| กติกา | ข้อมูล | ผลที่คาด |
|---|---|---|
| G1 | 0 บรรทัด · 1 · 30 · 31 บรรทัด `order status <i>` | ปฏิเสธ · รับ · รับ · ปฏิเสธทั้งชุด |
| G2 | ข้อความ `a` × 499 · × 500 · × 501 (ASCII 1 ตัว = 1 code point) · บรรทัดว่างแทรกระหว่าง 2 ข้อความ | รับ · รับ · ปฏิเสธ · ปฏิเสธทั้งชุด |
| G2 (ส่วนนำ) | `[[ORDER:90:120]] ` + `a` × 500 | รับ (ส่วนนำไม่นับ) |
| G2 (ไทย) | `ก` × 500 · `ก` × 501 | รับ · ปฏิเสธ |
| G3 | ติ๊กด่วน 4 · 5 · 6 บรรทัด | รับ · รับ · ปฏิเสธ · `data-urgent="true"` เมื่อรับ |
| G4 | หยุด Dispatcher → ปกติ 10 (`normal <i>`) → ด่วน 5 (`urgent a<i>`) → ด่วน 5 (`urgent b<i>`) → เปิด | `data-seq`: ด่วน 4 · ปกติ 1 · ด่วน 4 · ปกติ 1 · ด่วน 2 · ปกติที่เหลือ |
| G5 | ชุด 3 บรรทัด: `order fail2 check` · `order poison check` · `where is it` | `OK` attempts 3 · `ERROR` attempts 3 · `OK` attempts 1 |
| G6 | หยุด Dispatcher → ปกติ 30 × 6 + 19 = 199 → ส่ง 1 (= 200) → ส่ง 1 (= 201) → ด่วน 1 | รับ · รับ · 429 `Retry-After: 60` · รับ |
| G6 (Retry-After) | P = 200 แล้วส่ง 9 · 17 | `Retry-After: 120` · `180` |
| G8 | เหตุผล `abcdefghi` (9) · `abcdefghij` (10) · `abcdefghijk` (11) · และไทย `แก้ผลด่วน` (9 code points) · `แก้ผลด่วนจ` (10) · `แก้ผลด่วนจร` (11) | ปฏิเสธ · รับ · รับ |
| G9 / G10 | U2 วันเดียวกัน: OK 6 · WARN 4 → `60.0` none · แก้ OK 1 → WARN → `50.0` red · U1 มีแต่ INVALID → `NA` none | ตามที่ระบุ |
| G10 (59.9 / 60.1) | unit test `okRate()`: 599/1000 → 59.9 red · 600/1000 → 60.0 none · 601/1000 → 60.1 none | ตามที่ระบุ |
| G11 | `report-export-csv` | หัว `date,unit,total,ok,warn,alert,invalid,error,ok_rate` · ตรง `report-row` |
| G12 | `staff2` ดู `/results` หลัง `staff1` ส่ง · `admin1` POST submit / override · `staff1` เปิด `/telemetry` | ไม่เห็น U1 · 403 · `/login` หรือ 403 |
| V15 | 30 × `where is it` | `upstream-row` 2 แถว `data-count` > 0 |
| V16 | stop `mock-ai-1` รอ 10 วิ ส่ง 20 × `where is it` | ไม่มี `ERROR` |

## 4. ข้อมูลจริงสำหรับโหมด GPU
- ชุดวัดผลลับ 200 ข้อความ (`<id>.txt` · `manifest.csv`) ใช้เฉพาะบนเครื่องที่เช่า · ห้าม commit ข้อความ
- ขั้น C1 ใช้ 10 รายการแรกของ `ORDER = sorted(ids, key=lambda i: sha256(f"g4jy8geud7qr:{i}"))`
