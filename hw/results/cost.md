# ค่าใช้จ่าย Vast.ai · แทร็ก B

> สร้างด้วย `tools/make_p7_docs.py` จาก `results/vast_billing.csv` และ `results/cost-src/`
> **หมายเหตุ:** ไม่มีไฟล์ Billing CSV จากหน้าเว็บ Vast · `vast_billing.csv` สร้างจาก `vastai show invoices --raw` (API ของ Vast) ไม่ใช่ไฟล์ export จากหน้าเว็บ

| รายการ | ค่า |
|---|---|
| instance id | 67141418 |
| ป้าย | hw-76b-g4jy8g |
| GPU | 2× RTX 3090 (Nevada, US) |
| $/ชม. (dph_total) | 0.4452 |
| disk | 40 GB |
| เริ่ม (UTC · start_date ใน start.json) | 2026-12-21T14:40:11Z |
| จบ (UTC · destroy จาก instances_empty.txt) | 2026-12-21T16:28:50Z |
| เวลาใช้งาน (duration ใน end.json) | 1.782 ชม. |
| ค่า GPU | 0.774 USD |
| ค่า disk | 0.034 USD |
| ค่ารับส่งข้อมูล | 0.064 USD |
| เครื่องที่เปิดไม่ขึ้น | ไม่มี (ใบแจ้งหนี้ของแทร็ก B มี instance เดียว) |

## แถวใบแจ้งหนี้

| รายการ | จำนวน | อัตรา | USD |
|---|---:|---:|---:|
| Instance 67141418 GPU charge: hours * $/hr | 1.815 | 0.4267 | 0.774 |
| Instance 67141418 storage charge: hours * $/hr | 1.833 | 0.0185 | 0.034 |
| Instance 67141418 download charge | 11.800 | 0.005 | 0.063 |
| Instance 67141418 upload charge | 0.210 | 0.007 | 0.001 |

**รวม 0.872 USD**

ตรวจไขว้ 1: ยอดใช้จ่ายของบัญชี (total_spend 1.5528 หักใบแจ้งหนี้ instance อื่น 0.6800) = 0.8728 USD ต่างจากใบแจ้งหนี้ 0.09%

ตรวจไขว้ 2: `dph_total × duration` = 0.7933 USD ต่างจากใบแจ้งหนี้ 9.0% · ใบแจ้งหนี้คิดเวลา GPU 1.815 ชม. (end.json บันทึก 1.782 ชม. ก่อน destroy) และรวมค่ารับส่งข้อมูลที่ dph_total ไม่รวม · ใช้ใบแจ้งหนี้เป็นค่าจริง

credit คงเหลือ ณ 2026-12-22T02:22:51Z: 1.4472 USD
