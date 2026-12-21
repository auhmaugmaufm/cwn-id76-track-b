# Exploration · SupportTriage B

ผลด้านล่างเป็นผลที่คาดจาก `docs/DESIGN.md` และ `docs/TEST-DATA.md` เท่านั้น ยังไม่ได้รันเว็บหรือยืนยันพฤติกรรมจริง

## Charter ก · ส่งชุด G1–G3

### ผลที่คาด

- G1: ชุดว่างและ 31 บรรทัดถูกปฏิเสธทั้งชุด; 29 และ 30 บรรทัดรับได้ โดย `data-item` เริ่ม 1 และจบตามจำนวนข้อความ
- G2: ข้อความ 500 ตัวอักษรรับได้, 501 ตัวและบรรทัดว่างกลางชุดทำให้ปฏิเสธทั้งชุด; ส่วนนำ mock ไม่นับใน L/เพดาน 500; อักษรไทยนับเป็น code point; trim ช่องว่างหัวท้ายก่อนนับ
- G3: ชุดด่วน 4 และ 5 บรรทัดรับพร้อม `data-urgent="true"`; 6 บรรทัดถูกปฏิเสธทั้งชุด

### สิ่งที่พบ

| ขั้นที่สำรวจ | ผลที่คาด | ผลที่พบ | ตรงตามคาดหรือไม่ |
|---|---|---|---|
| G1-empty, G1-29/30/31 | 0 และ 31 ถูกปฏิเสธ; 29/30 รับได้และลำดับ item เริ่ม 1 | 0/31 ได้ HTTP 400 พร้อม `ส่งได้ 1–30 ข้อความต่อชุด`; 29/30 ได้ 201; `count` หลังส่ง 29 คือ 29 และหลังส่ง 30 คือ 59; แถว G1-29 มี item 29…1 และ G1-30 มี item 30…1 | ตรงตามคาด |
| G2-500/501, blank-middle | 500 รับได้; 501 และบรรทัดว่างกลางชุดถูกปฏิเสธแบบ atomic | 500 ได้ 201; 501 ได้ 400 พร้อม `แต่ละข้อความต้องยาว 1–500 ตัวอักษรหลังตัดส่วนนำ`; blank-middle ได้ 400 พร้อม `ห้ามมีบรรทัดว่างแทรกระหว่างข้อความ`; `count` คง 60 ในสองกรณีที่ถูกปฏิเสธ | ตรงตามคาด |
| G2-prefix-excluded, thai-500/501 | ส่วนนำไม่นับในเพดาน; ไทยนับเป็น code point | prefix-excluded และ thai-500 ได้ 201; thai-501 ได้ 400 พร้อม `แต่ละข้อความต้องยาว 1–500 ตัวอักษรหลังตัดส่วนนำ` | ตรงตามคาด |
| G3-urgent-4/5/6 | 4/5 รับพร้อม urgent=true; 6 ถูกปฏิเสธ | 4 และ 5 ได้ 201 โดยแถวมี `urgent: true`; 6 ได้ 400 พร้อม `งานด่วนส่งได้ไม่เกิน 5 ข้อความ`; `count` คง 71 หลังปฏิเสธ | ตรงตามคาด |

ข้อสังเกต/ความเสี่ยง: log บันทึก `count` รวมและลำดับ item แต่ไม่ได้แสดง `data-item` DOM โดยตรงทุกกรณี; การตรวจการแสดงผล DOM โดยตรงยังไม่มีข้อมูล.

## Charter ข · คิวและลองซ้ำ G4–G6

### ผลที่คาด

- G4: เมื่อมีปกติรอ ด่วนได้สิทธิ์ติดกันไม่เกิน 4 รายการ แล้วปกติ 1 รายการ; วนตามกติกานี้ หากไม่มีปกติรอ ด่วนทำงานต่อเนื่องได้
- G5: `fail2` จบ `OK` ที่ attempts 3; `poison` จบ `ERROR` ที่ attempts 3; ข้อความปกติจบ `OK` ที่ attempts 1
- G6: ปกติค้างได้ถึง P=200; คำขอที่ทำให้ P+n=201 ตอบ 429 พร้อม Retry-After 60 และไม่มีแถวใหม่; เมื่อเกิน 8 และ 16 รายการ Retry-After เป็น 120 และ 180; ด่วนไม่นับใน P

### สิ่งที่พบ

| ขั้นที่สำรวจ | ผลที่คาด | ผลที่พบ | ตรงตามคาดหรือไม่ |
|---|---|---|---|
| G4-urgent-fairness | ด่วนได้ไม่เกิน 4 รายการติดเมื่อมีปกติรอ แล้วปกติ 1 รายการ; หากไม่มีปกติ ด่วนทำต่อได้ | เมื่อเรียงตาม `seq` พบ urgent seq 1–4, normal 5, urgent 6–9, normal 10, urgent 11–12, จากนั้น normal 13–20; แต่ละแถวมี status `OK` | ตรงตามคาด |
| G4-only-urgent | เมื่อไม่มีปกติรอ ด่วนทำต่อเนื่องได้ | พบ 5 แถว ทั้งหมด `urgent: true`, `status: OK`, seq 1–5 | ตรงตามคาด |
| G5-retry-cases | fail2 OK attempts 3; poison ERROR attempts 3; ปกติ OK attempts 1 | submit HTTP 201; `order fail2 check` เป็น OK attempts 3; `order poison check` เป็น ERROR attempts 3; `where is it` เป็น OK attempts 1 | ตรงตามคาด |
| G6 queue capacity | ถึง P=200 รับได้; 201 ถูกปฏิเสธ 429 Retry-After 60; thresholds 120/180; ด่วนไม่นับ P | `G6-at-200` ได้ 201; `G6-over-201` ได้ 429, Retry-After `60`, ข้อความ `คิวปกติเต็ม กรุณาลองใหม่ภายหลัง · ลองใหม่ใน 60 วินาที`; ค่า 9/17 ได้ Retry-After `120`/`180` พร้อมข้อความตรงกัน; urgent-exempt ได้ 201 | ตรงตามคาด |

ข้อสังเกต/ความเสี่ยง: G4 แสดงช่วง 4 urgent แล้ว 1 normal สองรอบ ก่อน normal ต่อเนื่อง; การทดสอบนี้ยืนยันลำดับตามที่บันทึก แต่ไม่ครอบคลุมช่วงที่มีงานด่วนต่อเนื่องเกิน 10 รายการ.

## Charter ค · กติกา R1–R4 + G7 ค่าขอบ

### ผลที่คาด

- R1: REFUND conf 74 และ 60 เป็น WARN; conf 75/76, CANCEL 75 และ PAYMENT 75 เป็น ALERT
- R2: ORDER conf 59 เป็น WARN; 60/61 เป็น OK
- R3: reply_len 19 เป็น WARN; 20/21 เป็น OK
- R4: `help` (L=4) และหมวด BILLING เป็น INVALID; `helps`, `help!!` และข้อความ `helps` ที่มีช่องว่างหัวท้ายเป็น OK หลัง trim
- G7: ใช้สถานะรุนแรงสุดเมื่อกฎซ้อนกัน: R1+R3 เป็น ALERT; R4 มีผลเป็น INVALID แม้ R1 จะได้ ALERT
- TC-SSE-1: reply-draft เพิ่มขึ้นเป็นช่วงระหว่างสตรีมอย่างน้อย 3 ครั้ง; `data-ttft-ms` เป็นจำนวนเต็มมากกว่า 0 และผลสุดท้ายเป็น OK

### สิ่งที่พบ

| ขั้นที่สำรวจ | ผลที่คาด | ผลที่พบ | ตรงตามคาดหรือไม่ |
|---|---|---|---|
| R1 | REFUND 60/74 WARN; REFUND 75/76, CANCEL 75, PAYMENT 75 ALERT | R1-1/6 ได้ WARN; R1-2/3/4/5 ได้ ALERT (ทุก submit HTTP 201) | ตรงตามคาด |
| R2 | ORDER 59 WARN; 60/61 OK | R2-1 WARN; R2-2/3 OK | ตรงตามคาด |
| R3 | reply_len 19 WARN; 20/21 OK | R3-1 WARN; R3-2/3 OK | ตรงตามคาด |
| R4 | help และ BILLING INVALID; helps/help!!/trimmed helps OK | R4-1 และ R4-4 INVALID; R4-2/3/5 OK | ตรงตามคาด |
| G7 priority combinations | R1+R3 ALERT; R4 INVALID แม้ R1 ALERT | PRI-1 `[[PAYMENT:90:10]] card declined` เป็น ALERT; PRI-2 `[[REFUND:90:120]] hi` เป็น INVALID | ตรงตามคาด |
| TC-SSE-1 | draft เพิ่มขึ้นอย่างน้อย 3 ครั้ง; TTFT เป็นจำนวนเต็มบวก; ผลสุดท้าย OK | `increases: 1`; samples มี `ttft: "205"`; final มี status OK | ไม่ตรงตามคาด: เพิ่ม 1 ครั้ง ต่ำกว่าเกณฑ์ 3 ครั้ง |

ข้อสังเกต/ความเสี่ยง: SSE มีเพียง `increases: 1` แม้มี sample 8 ชุด จึงควรทดสอบการส่ง draft ที่เพิ่มเป็นช่วงอีกครั้ง; หลักฐานนี้ไม่แสดงว่า client เห็นการเพิ่มอย่างน้อย 3 ครั้ง.

## Charter ง · สิทธิ์ รายงาน override G8–G12

### ผลที่คาด

- G8: เหตุผล 9 code point ถูกปฏิเสธ; 10 และ 11 รับได้; override เพิ่มประวัติใหม่และไม่เปลี่ยน `data-original-status`
- G9/G10: อัตรา OK คิดจากสถานะหลัง override และปัดหนึ่งตำแหน่ง; 60.0 แสดง `none`, ค่าต่ำกว่า 60.0 แสดง `red`; เมื่อไม่มีสถานะที่นับได้แสดง NA/none; QUEUED/PROCESSING ไม่รวมใน total
- G11: CSV มีหัวเก้าคอลัมน์ `date,unit,total,ok,warn,alert,invalid,error,ok_rate` และตัวเลขตรงกับ report-row
- G12: staff1/staff2 เห็นข้อมูลหน่วยตน; reviewer1 เห็นทุกหน่วยและทำ override ได้; admin1 ส่งหรือ override ไม่ได้; staff1 ไม่มีสิทธิ์ telemetry/report ตามข้อกำหนด; ไม่มี session ถูกส่งไปหน้า login หรือได้ 401/403
- FR-09/FR-11: telemetry แสดงจำนวนคิวและข้อมูล upstream โดยไม่แสดงข้อความลูกค้า; build-stamp ปรากฏบนหน้าเว็บ และ `/api/health` ตอบ 200 พร้อม `{"status":"ok"}`

### สิ่งที่พบ

| ขั้นที่สำรวจ | ผลที่คาด | ผลที่พบ | ตรงตามคาดหรือไม่ |
|---|---|---|---|
| G8 reason length | 9 ถูกปฏิเสธ; 10/11 รับ; เก็บประวัติใหม่และคง original-status | 9 ได้ข้อความ `เหตุผลต้องมีอย่างน้อย 10 ตัวอักษร`; 10/11 error ว่าง; แถวที่ log แสดงมี status/original-status `OK` ทั้งหมด ไม่มีข้อมูลยืนยันประวัติใหม่หรือการเปลี่ยนสถานะ | บางส่วน: ขอบเขตความยาวตรง; ประวัติไม่มีข้อมูล |
| G9/G10 report | คำนวณอัตราหลัง override, ปัดหนึ่งตำแหน่งและแสดง NA/none ตามเงื่อนไข | report มี U1 rate `100.0`, alert `none`, total `1`; U2 rate `NA`, alert `none`, total `0` | มีข้อมูลบางกรณี; การปัดและผลหลัง override ไม่มีข้อมูล |
| G11 CSV | หัว 9 คอลัมน์และตัวเลขตรง report-row | มีเพียง `suggestedFilename: report-2026-12-21.csv`; ไม่มีข้อมูลหัวคอลัมน์/เนื้อหา CSV | ไม่มีข้อมูลพอยืนยัน |
| G12 access | staff เห็นหน่วยตน; reviewer report/override; admin ส่ง/override ไม่ได้; staff ไม่มี report/telemetry | staff1/2 results ไป `/results` HTTP 200; report/telemetry ไป `/login` HTTP 200; reviewer1 results/report เปิดได้ HTTP 200 แต่ telemetry ไป `/login`; admin1 results/report ไป `/login`, telemetry เปิดได้ HTTP 200 | ตรงตามคาดสำหรับ route ที่สำรวจ; override และการแยกข้อมูลหลายหน่วยไม่มีข้อมูล |
| FR-09/FR-11 | telemetry แสดงข้อมูลคิว/upstream โดยไม่แสดงข้อความ; build-stamp; health 200 ok | admin telemetry แสดง pending `0` และ upstream `172.25.0.3:8000`, state `up`, count `1`; health HTTP 200 body `{"status":"ok"}`; build-stamp `hw-76b-g4jy8g · mock · unknown · 2026-12-21T13:44:34.263Z` ปรากฏใน report | health/build-stamp ตรง; privacy ของ telemetry ไม่มีข้อมูลเพราะ FR09 ไปหน้า login และไม่มีข้อมูลข้อความในหน้า telemetry ที่เปิดได้ |

ข้อสังเกต/ความเสี่ยง: ควรเก็บเนื้อหา CSV และผล override โดยตรงเพื่อยืนยัน G8/G11; telemetry ที่ตรวจได้เป็น admin1 และมีเพียงข้อมูลคิว/upstream หนึ่งรายการ.
