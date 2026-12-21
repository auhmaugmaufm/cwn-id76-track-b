# Test Charters · SupportTriage (แทร็ก B · ข้อ 5)

Time box ต่อใบ = 30 นาที · โหมดจำลอง (`AI_MODE=mock`) · ข้อมูล: `docs/TEST-DATA.md` · Test Plan: `test/TEST-PLAN.md`
บันทึกผลสำรวจลง `test/EXPLORATION.md` (ถ้ามี) · เจอบั๊กให้ระบุ TC ที่เกี่ยวข้อง

## Charter ก · ส่งชุด G1–G3
- **Mission:** สำรวจการส่งข้อความเป็นชุดที่ `/submit` เพื่อหาข้อบกพร่องของการตรวจขนาดชุด ความยาวข้อความ และชุดด่วน ว่าปฏิเสธ/รับตรงค่าขอบ และปฏิเสธทั้งชุดแบบ atomic
- **Areas:** `/submit` (`submit-text` `submit-urgent` `submit-send` `submit-error`) · `POST /api/submit` · Outbox (`items`, `data-item`) · G1 (29/30/31/0) · G2 (499/500/501/บรรทัดว่าง/อักษรไทย/ส่วนนำไม่นับ/ช่องว่างหัวท้าย) · G3 (4/5/6) · FR-02 FR-03 · BR G1 G2 G3 · US-01 US-02 US-03
- **Time box:** 30 นาที
- **Risks:** ค่าขอบคลาดเคลื่อน (เช่น 30 ถูกปฏิเสธ) · นับความยาวผิด (byte แทน code point · นับส่วนนำ `[[…]]`) · ปฏิเสธไม่ทั้งชุด (บันทึกบางแถว) · `item_no` ไม่เริ่มที่ 1 · ข้อความเต็มไม่ถูกเก็บ

## Charter ข · คิวและลองซ้ำ G4–G6
- **Mission:** สำรวจพฤติกรรมคิว (ด่วนก่อน 4:1) การลองซ้ำ 3 ครั้ง และเพดานคิว 429 เมื่อ Dispatcher หยุด/เปิด เพื่อหาลำดับหรือการนับที่ผิด
- **Areas:** Test API (`reset` · `dispatcher`) · Dispatcher `FOR UPDATE SKIP LOCKED` · `data-seq` `data-attempts` `data-status` · mock (`poison` `fail2`) · G4 (ด่วนติดกัน 3/4 · ไม่มีปกติรอ) · G5 (ล้ม 1/2/3 ครั้ง) · G6 (P 199/200/201 · `Retry-After` 60/120/180 · ด่วนไม่นับ) · FR-02 FR-04 FR-12 · BR G4 G5 G6 · US-04 US-05 US-06
- **Time box:** 30 นาที
- **Risks:** ปกติอดตายหรือด่วนแซงเกิน 4 · นับ P ผิด (รวมด่วน/ไม่รวม PROCESSING) · 429 แต่บันทึกแถว · `Retry-After` สูตรผิด · attempts เกิน 3 · ลองซ้ำเมื่อ JSON แปลงไม่ได้ (ต้อง ERROR ทันที) · ส่ง 300 ทีเดียวทำให้ทดสอบล่ม (ส่งทีละ 30)

## Charter ค · กติกา R1–R4 + G7 ค่าขอบ
- **Mission:** สำรวจการตัดสินสถานะ OK/WARN/ALERT/INVALID จากส่วนนำ `[[CATEGORY:conf:reply_len]]` ที่ค่าขอบทุกจุด และลำดับความรุนแรงเมื่อหลายกติกาซ้อนกัน พร้อมตรวจ SSE reply-draft
- **Areas:** `web/lib/rules.ts` (ผ่านพฤติกรรมภายนอก) · `/results` `data-status` · `/items/[id]` `reply-draft` `data-ttft-ms` · R1 (74/75/76 · หมวดเงิน CANCEL REFUND PAYMENT) · R2 (59/60/61) · R3 (19/20/21) · R4 (L 4/5/6 · BILLING · ช่องว่างหัวท้าย) · G7 (R1+R3 · R4+R1) · FR-04 FR-05 FR-06 FR-12 FR-13 · BR R1 R2 R3 R4 G7 · US-08 US-09 US-10 US-11 US-12
- **Time box:** 30 นาที
- **Risks:** off-by-one ที่ค่าขอบ (≥ vs >) · หมวดเงินถูกตัดสินด้วย R2 · นับ L รวมส่วนนำหรือไม่ trim · ลำดับ G7 ผิด · reply-draft ไม่สตรีม (เด้งมาทีเดียว) · `data-ttft-ms` เป็น 0/ว่าง · BUG_MODE ซ่อนความผิดที่ค่าขอบ

## Charter ง · สิทธิ์ รายงาน override G8–G12
- **Mission:** สำรวจสิทธิ์ 3 บทบาท การแก้ผลพร้อมเหตุผล รายงานรายวัน/สีแดง และ CSV เพื่อหาการรั่วของข้อมูลข้ามทีม สิทธิ์เกิน และตัวเลขรายงานที่ไม่ตรง
- **Areas:** `/login` · `/results` (`override-open` `override-status` `override-reason` `override-submit` `override-error`) · `/report` (`report-date` `report-row` `report-export-csv`) · `/telemetry` (`telemetry-pending` `upstream-row`) · build-stamp · `/api/health` · G8 (9/10/11 · append-only) · G9 (NA · 66.7 · ปัดครึ่งขึ้น · ไม่นับ INVALID ERROR QUEUED) · G10 (59.9/60.0/60.1) · G11 (หัว 9 คอลัมน์) · G12 (staff1 staff2 reviewer1 admin1 ทั้งหน้าและ API) · FR-01 FR-07 FR-08 FR-09 FR-10 FR-11 · BR G8 G9 G10 G11 G12 · US-13 US-14 US-15 US-16
- **Time box:** 30 นาที
- **Risks:** staff2 เห็นแถว U1 · admin1 ส่ง/แก้ได้ · staff1 เข้า /telemetry ได้ · override ทับของเดิมหรือ `data-original-status` เปลี่ยน · เหตุผลสั้นกว่า 10 ผ่าน (นับ byte ของภาษาไทย) · `total` นับ QUEUED · ปัดเศษผิด · เกณฑ์แดง `<` กับ `≤` · CSV ไม่ตรงหน้า · /telemetry แสดงข้อความลูกค้า
