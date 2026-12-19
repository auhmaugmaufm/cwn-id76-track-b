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

## 3. กติกากลาง (รหัส TC ใช้ตรงกับ Test Plan ระยะ D)

| TC | กติกา | ข้อมูล | ผลที่คาด |
|---|---|---|---|
| TC-G1-1 | G1 | ชุด 0 บรรทัด (กล่องว่าง) | ปฏิเสธ `submit-error` |
| TC-G1-2 | G1 | 30 บรรทัด `order status <i>` | รับ 30 แถว · `data-item` 1–30 |
| TC-G1-3 | G1 | 31 บรรทัด | ปฏิเสธทั้งชุด (ไม่มีแถวใหม่) |
| TC-G2-1 | G2 | ข้อความ `a` × 500 | รับ |
| TC-G2-2 | G2 | ข้อความ `a` × 501 ในชุดเดียวกับข้อความถูก 2 บรรทัด | ปฏิเสธทั้งชุด |
| TC-G2-3 | G2 | บรรทัดว่างแทรกระหว่าง 2 ข้อความ | ปฏิเสธทั้งชุด |
| TC-G2-4 | G2 | `[[ORDER:90:120]] ` + `a` × 500 | รับ (ส่วนนำไม่นับ) |
| TC-G2-5 | G2 | `ก` × 500 · `ก` × 501 | รับ · ปฏิเสธ |
| TC-G3-1 | G3 | ติ๊กด่วน 4 บรรทัด | รับ · `data-urgent="true"` |
| TC-G3-2 | G3 | ติ๊กด่วน 5 บรรทัด | รับ · `data-urgent="true"` |
| TC-G3-3 | G3 | ติ๊กด่วน 6 บรรทัด | ปฏิเสธทั้งชุด |
| TC-G4-1 | G4 | หยุด Dispatcher → ปกติ 10 (`normal <i>`) → ด่วน 5 (`urgent a<i>`) → ด่วน 5 (`urgent b<i>`) → เปิด | `data-seq`: ด่วน 4 · ปกติ 1 · ด่วน 4 · ปกติ 1 · ด่วน 2 · ปกติที่เหลือ · ด่วนทุกรายการถูกหยิบก่อนปกติรายการที่ 3 |
| TC-G4-2 | G4 | หยุด → ด่วน 5 อย่างเดียว → เปิด | ด่วน 5 ติดกัน (ไม่มีปกติรอ) |
| TC-G5-1 | G5 | ชุด 3 บรรทัด: `order fail2 check` · `order poison check` · `where is it` | `OK` attempts 3 · `ERROR` attempts 3 · `OK` attempts 1 |
| TC-G6-1 | G6 | หยุด Dispatcher → ปกติค้าง 199 (30 × 6 + 19) | รับทุกชุด |
| TC-G6-2 | G6 | ต่อจาก TC-G6-1 → ส่ง 1 (P + n = 200) | รับ |
| TC-G6-3 | G6 | ต่อจาก TC-G6-2 → ส่ง 1 (P + n = 201) | 429 + `Retry-After: 60` · `submit-error` · ไม่บันทึกแถว |
| TC-G6-4 | G6 | ต่อจาก TC-G6-3 → ส่งชุดด่วน 1 | รับ (ด่วนไม่นับ) |
| TC-G6-5 | G6 | P = 200 แล้วส่ง 9 · 17 | 429 `Retry-After: 120` · `180` |
| TC-G7-1 | G7 | TC-PRI-1 · TC-PRI-2 · TC-R4-4 ในตาราง 2 | ตามตาราง |
| TC-G8-1 | G8 | เหตุผล `abcdefghi` (9) หรือ `แก้ผลด่วน` (9 code points) | ปฏิเสธ `override-error` |
| TC-G8-2 | G8 | เหตุผล `abcdefghij` (10) หรือ `แก้ผลด่วนจ` (10) | รับ · `data-original-status` คงค่าเดิม |
| TC-G8-3 | G8 | เหตุผล `abcdefghijk` (11) หรือ `แก้ผลด่วนจร` (11) | รับ |
| TC-G9-1 | G9 G10 | U2 วันเดียวกัน: OK 6 · WARN 4 | `60.0` · `none` · `data-total` 10 |
| TC-G9-2 | G9 G10 | ต่อจาก TC-G9-1 แก้ OK 1 → WARN | `50.0` · `red` |
| TC-G9-3 | G9 | U1 มีแต่ INVALID · รายการที่ยัง QUEUED ไม่นับใน `data-total` | `NA` · `none` |
| TC-G10-1 | G10 | unit test `okRate()`: 599/1000 · 600/1000 · 601/1000 | 59.9 red · 60.0 none · 60.1 none |
| TC-G11-1 | G11 | `report-export-csv` | หัว `date,unit,total,ok,warn,alert,invalid,error,ok_rate` · ตรง `report-row` |
| TC-G12-1 | G12 | `staff1` ส่งแล้ว `staff2` ดู `/results` | ไม่เห็นแถว U1 |
| TC-G12-2 | G12 | `admin1` POST submit / override | 403 |
| TC-G12-3 | G12 | `staff1` เปิด `/telemetry` | `/login` หรือ 403 |
| TC-LB-1 | V15 | 30 × `where is it` | `upstream-row` 2 แถว `data-count` > 0 |
| TC-LB-2 | V16 | stop `mock-ai-1` รอ 10 วิ ส่ง 20 × `where is it` | ไม่มี `ERROR` |

## 4. ข้อมูลจริงสำหรับโหมด GPU
- ชุดวัดผลลับ 200 ข้อความ (`<id>.txt` · `manifest.csv`) ใช้เฉพาะบนเครื่องที่เช่า · ห้าม commit ข้อความ
- ขั้น C1 ใช้ 10 รายการแรกของ `ORDER = sorted(ids, key=lambda i: sha256(f"g4jy8geud7qr:{i}"))`
