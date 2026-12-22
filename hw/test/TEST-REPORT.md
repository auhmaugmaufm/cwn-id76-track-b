# Test Report · SupportTriage

| รหัส | ชื่อ | ผล | ระยะเวลา | GIF | สาเหตุ |
|---|---|---|---:|---|---|
| TC-R1-1 | R1 REFUND conf 74 | ผ่าน | 2.69s | ../evidence/gif/TC-R1-1.gif | — |
| TC-R1-2 | R1 REFUND conf 75 | ผ่าน | 2.48s | ../evidence/gif/TC-R1-2.gif | — |
| TC-R1-3 | R1 REFUND conf 76 | ผ่าน | 2.46s | ../evidence/gif/TC-R1-3.gif | — |
| TC-R1-4 | R1 CANCEL conf 75 | ผ่าน | 2.44s | ../evidence/gif/TC-R1-4.gif | — |
| TC-R1-5 | R1 PAYMENT conf 75 | ผ่าน | 2.45s | ../evidence/gif/TC-R1-5.gif | — |
| TC-R1-6 | R1 หมวดเงิน conf 60 ใช้ R1 ไม่ใช่ R2 | ผ่าน | 2.46s | ../evidence/gif/TC-R1-6.gif | — |
| TC-R2-1 | R2 ORDER conf 59 | ผ่าน | 2.43s | ../evidence/gif/TC-R2-1.gif | — |
| TC-R2-2 | R2 ORDER conf 60 | ผ่าน | 2.46s | ../evidence/gif/TC-R2-2.gif | — |
| TC-R2-3 | R2 ORDER conf 61 | ผ่าน | 2.44s | ../evidence/gif/TC-R2-3.gif | — |
| TC-R3-1 | R3 reply_len 19 | ผ่าน | 0.80s | ../evidence/gif/TC-R3-1.gif | — |
| TC-R3-2 | R3 reply_len 20 | ผ่าน | 0.78s | ../evidence/gif/TC-R3-2.gif | — |
| TC-R3-3 | R3 reply_len 21 | ผ่าน | 1.35s | ../evidence/gif/TC-R3-3.gif | — |
| TC-R4-1 | R4 L=4 | ผ่าน | 2.48s | ../evidence/gif/TC-R4-1.gif | — |
| TC-R4-2 | R4 L=5 | ผ่าน | 2.45s | ../evidence/gif/TC-R4-2.gif | — |
| TC-R4-3 | R4 L=6 | ผ่าน | 2.42s | ../evidence/gif/TC-R4-3.gif | — |
| TC-R4-4 | R4 หมวดนอกรายการ BILLING | ผ่าน | 2.41s | ../evidence/gif/TC-R4-4.gif | — |
| TC-R4-5 | R4 ตัดช่องว่างหัวท้ายก่อนนับ L (L=5) | ผ่าน | 2.46s | ../evidence/gif/TC-R4-5.gif | — |
| TC-PRI-1 | G7 R1+R3 → ALERT | ผ่าน | 0.80s | ../evidence/gif/TC-PRI-1.gif | — |
| TC-PRI-2 | G7 R4+R1 → INVALID | ผ่าน | 2.43s | ../evidence/gif/TC-PRI-2.gif | — |
| TC-SSE-1 | SSE reply-draft สตรีมทีละ chunk | ผ่าน | 4.76s | ../evidence/gif/TC-SSE-1.gif | — |
| TC-G1-1 | G1 ชุดว่าง 0 บรรทัด | ผ่าน | 0.33s | ../evidence/gif/TC-G1-1.gif | — |
| TC-G1-2 | G1 ชุด 30 บรรทัด | ผ่าน | 4.75s | ../evidence/gif/TC-G1-2.gif | — |
| TC-G1-3 | G1 ชุด 31 บรรทัด | ผ่าน | 0.36s | ../evidence/gif/TC-G1-3.gif | — |
| TC-G1-4 | G1 ชุด 29 บรรทัด | ผ่าน | 5.76s | ../evidence/gif/TC-G1-4.gif | — |
| TC-G2-1 | G2 ข้อความ 500 ตัว | ผ่าน | 2.44s | ../evidence/gif/TC-G2-1.gif | — |
| TC-G2-2 | G2 ข้อความ 501 ตัวในชุดเดียวกับข้อความถูก 2 บรรทัด | ผ่าน | 0.37s | ../evidence/gif/TC-G2-2.gif | — |
| TC-G2-3 | G2 บรรทัดว่างแทรก | ผ่าน | 0.33s | ../evidence/gif/TC-G2-3.gif | — |
| TC-G2-4 | G2 ส่วนนำไม่นับในเพดาน 500 | ผ่าน | 2.48s | ../evidence/gif/TC-G2-4.gif | — |
| TC-G2-5 | G2 อักษรไทย 500/501 code point | ผ่าน | 2.43s | ../evidence/gif/TC-G2-5.gif | — |
| TC-G2-6 | G2 ข้อความ 1 ตัวอักษร | ผ่าน | 2.44s | ../evidence/gif/TC-G2-6.gif | — |
| TC-G3-1 | G3 ด่วน 4 บรรทัด | ผ่าน | 2.52s | ../evidence/gif/TC-G3-1.gif | — |
| TC-G3-2 | G3 ด่วน 5 บรรทัด | ผ่าน | 2.49s | ../evidence/gif/TC-G3-2.gif | — |
| TC-G3-3 | G3 ด่วน 6 บรรทัด | ผ่าน | 0.35s | ../evidence/gif/TC-G3-3.gif | — |
| TC-OUT-1 | Outbox เก็บข้อความเต็มและ item_no | ผ่าน | 2.45s | ../evidence/gif/TC-OUT-1.gif | — |
| TC-G4-1 | G4 ลำดับ 4:1 | ผ่าน | 3.85s | ../evidence/gif/TC-G4-1.gif | — |
| TC-G4-2 | G4 ไม่มีปกติรอ | ผ่าน | 2.51s | ../evidence/gif/TC-G4-2.gif | — |
| TC-G5-1 | G5 ลองซ้ำ 3 ครั้ง | ผ่าน | 4.51s | ../evidence/gif/TC-G5-1.gif | — |
| TC-G5-2 | G5 JSON ผิดรูป → ERROR ทันที ไม่ลองซ้ำ | ผ่าน | 0.49s | ../evidence/gif/TC-G5-2.gif | — |
| TC-G6-1 | G6 คิวปกติ P=199 | ผ่าน | 0.74s | ../evidence/gif/TC-G6-1.gif | — |
| TC-G6-2 | G6 P+n=200 | ผ่าน | 0.84s | ../evidence/gif/TC-G6-2.gif | — |
| TC-G6-3 | G6 P+n=201 | ผ่าน | 0.90s | ../evidence/gif/TC-G6-3.gif | — |
| TC-G6-4 | G6 ด่วนไม่นับ | ผ่าน | 0.94s | ../evidence/gif/TC-G6-4.gif | — |
| TC-G6-5 | G6 Retry-After 120/180 | ผ่าน | 0.97s | ../evidence/gif/TC-G6-5.gif | — |
| TC-G7-1 | G7 ลำดับสถานะ | ผ่าน | 2.49s | ../evidence/gif/TC-G7-1.gif | — |
| TC-G8-1 | G8 เหตุผล 9 ตัว | ผ่าน | 2.75s | ../evidence/gif/TC-G8-1.gif | — |
| TC-G8-2 | G8 เหตุผล 10 ตัว | ผ่าน | 2.86s | ../evidence/gif/TC-G8-2.gif | — |
| TC-G8-3 | G8 เหตุผล 11 ตัว | ผ่าน | 3.05s | ../evidence/gif/TC-G8-3.gif | — |
| TC-G8-4 | G8 override เพิ่มอย่างเดียว (append-only) | ผ่าน | 3.24s | ../evidence/gif/TC-G8-4.gif | — |
| TC-G9-1 | G9 G10 อัตราปกติ 60.0 | ผ่าน | 3.02s | ../evidence/gif/TC-G9-1.gif | — |
| TC-G9-2 | G9 G10 แก้ผลแล้วเปลี่ยนอัตรา | ผ่าน | 3.12s | ../evidence/gif/TC-G9-2.gif | — |
| TC-G9-3 | G9 NA และไม่นับ QUEUED | ผ่าน | 2.65s | ../evidence/gif/TC-G9-3.gif | — |
| TC-G9-4 | G9 ปัดครึ่งขึ้น 1 ตำแหน่ง | ผ่าน | 2.65s | ../evidence/gif/TC-G9-4.gif | — |
| TC-G10-1 | G10 unit test okRate() ค่าขอบ | ผ่าน | 2.32s | ../evidence/gif/TC-G10-1.gif | — |
| TC-G11-1 | G11 CSV | ผ่าน | 3.08s | ../evidence/gif/TC-G11-1.gif | — |
| TC-G12-1 | G12 ทีมอื่นไม่เห็น | ผ่าน | 2.57s | ../evidence/gif/TC-G12-1.gif | — |
| TC-G12-2 | G12 admin1 ส่ง/แก้ไม่ได้ | ผ่าน | 0.48s | ../evidence/gif/TC-G12-2.gif | — |
| TC-G12-3 | G12 staff1 เปิด /telemetry ไม่ได้ | ผ่าน | 0.23s | ../evidence/gif/TC-G12-3.gif | — |
| TC-G12-4 | G12 reviewer1 เห็นทุกทีม | ผ่าน | 3.03s | ../evidence/gif/TC-G12-4.gif | — |
| TC-G12-5 | G12 ไม่ล็อกอินเรียก API/หน้า | ผ่าน | 0.26s | ../evidence/gif/TC-G12-5.gif | — |
| TC-G12-6 | G12 ผู้ส่งงานแก้ผลไม่ได้ / ดู /report ไม่ได้ | ผ่าน | 2.40s | ../evidence/gif/TC-G12-6.gif | — |
| TC-LB-1 | V15 กระจายโหลด 2 mock | ผ่าน | 5.94s | ../evidence/gif/TC-LB-1.gif | — |
| TC-LB-2 | V16 failover mock-ai-1 | ผ่าน | 53.79s | ../evidence/gif/TC-LB-2.gif | — |
| TC-FR01-1 | เข้าสู่ระบบสำเร็จและ cookie HttpOnly | ผ่าน | 0.28s | ../evidence/gif/TC-FR01-1.gif | — |
| TC-FR01-2 | เข้าสู่ระบบด้วยรหัสผิด | ผ่าน | 0.49s | ../evidence/gif/TC-FR01-2.gif | — |
| TC-FR09-1 | /telemetry ของ admin1 | ผ่าน | 4.94s | ../evidence/gif/TC-FR09-1.gif | — |
| TC-FR11-1 | build-stamp และ health | ผ่าน | 0.34s | ../evidence/gif/TC-FR11-1.gif | — |
| TC-FR06-1 | /results ≥ 300 แถว ไม่แบ่งหน้า ใหม่อยู่บน | ผ่าน | 47.88s | ../evidence/gif/TC-FR06-1.gif | — |
| TC-NFR-4 | 30 ข้อความได้สถานะสุดท้ายใน 60 วินาที | ผ่าน | 5.78s | ../evidence/gif/TC-NFR-4.gif | — |
| TC-BUG-1 | BUG_MODE=1 ทำให้ค่าขอบผิด | ผ่าน | 2.89s | ../evidence/gif/TC-BUG-1.gif | — |
| TC-ML-1 | split และ train-config ทำซ้ำได้ | ผ่าน | 0.23s | ../evidence/gif/TC-ML-1.gif | — |
| TC-ML-2 | Serving และ SLO (ขั้น GPU แยกจากชุด mock) | ผ่าน | 0.24s | ../evidence/gif/TC-ML-2.gif | — |

## สรุป

- ผลใน JSON: 71
- ผ่าน: 71
- ไม่ผ่าน: 0
- ข้าม: 0
