# BUGS-SECRET · SupportTriage (`BUG_MODE=1`)

> เอกสารลับของระยะ D5 (Bug Hunt) และ V17 · ผู้รันชุดทดสอบใน D5 ต้องไม่เปิดไฟล์นี้ก่อนสรุปผล · ห้ามมีคำใบ้บนหน้าเว็บ ล็อก หรือข้อความตอบกลับ

ทั้ง 3 บั๊กอยู่ในกลุ่มที่โจทย์อนุญาต (R1–R4 · G3–G6) ผิดเฉพาะที่ค่าขอบ และอ่านค่า `BUG_MODE` ในไฟล์เดียว `web/lib/rules.ts` · `BUG_MODE=0` ทำงานถูกต้องทั้งหมด

| # | กติกา | ปกติ (`BUG_MODE=0`) | ผิด (`BUG_MODE=1`) | ค่าขอบที่ผิด | TC ที่ควรจับ · ชุดผู้สอน |
|---|---|---|---|---|---|
| BUG-01 | **R1** เส้น `conf_pct` = 75 | หมวดเงิน `conf ≥ 75` → `ALERT` | `conf > 75` → `ALERT` | `[[REFUND:75:120]] refund please` ควร `ALERT` ได้ `WARN` · (74 · 76 ยังถูก) | TC-R1-2 · TC-R1-4 · TC-R1-5 · V2 |
| BUG-02 | **R4** เส้น L = 5 | `L < 5` → `INVALID` | `L < 4` → `INVALID` | `help` (L 4) ควร `INVALID` ได้ `OK` · (`helps` · `help!!` ยังถูก) | TC-R4-1 · V5 |
| BUG-03 | **G6** เส้น P + n = 200 | รับเมื่อ `P + n ≤ 200` | รับเมื่อ `P + n ≤ 201` | P + n = 201 ควรได้ 429 แต่ถูกรับ · (200 รับ · 202 → 429 ยังถูก) | TC-G6-3 · V11 |

## รูปแบบใน `web/lib/rules.ts`
```ts
const MODE = process.env.BUG_MODE?.trim() === '1' ? 1 : 0;
export const MONEY_ALERT_MIN_CONF = 75 + MODE;   // BUG-01
export const MIN_TEXT_LEN = 5 - MODE;            // BUG-02
export const NORMAL_QUEUE_CAP = 200 + MODE;      // BUG-03
```
- `Retry-After` ยังคิดจาก 200 (เฉพาะเงื่อนไขรับ/ไม่รับที่ผิด)
- ผลที่คาดของ V17: ชุดผู้สอนไม่ผ่าน V2 · V5 · V11 = 3 กติกา
