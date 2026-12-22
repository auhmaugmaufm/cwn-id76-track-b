# COMPARE · baseline vs trained (ชุด validation 800 ข้อความ ที่มีเฉลย)

> สร้างด้วย `tools/make_p7_docs.py` จาก `results/quality/{baseline,trained}-val.jsonl` · คำนวณด้วย `app/ai/eval/score_val.py` · ชุดลับไม่มีเฉลย จึงไม่ใช้ตัดสินความผิด

| ตัวชี้วัด | baseline | trained | ต่าง |
|---|---:|---:|---:|
| macro_f1_category | 0.893 | 0.999 | +0.106 |
| acc_intent | 80.9 | 99.5 | +18.6 |
| json_valid_pct | 100.0 | 100.0 | +0.0 |

## แถว validation ที่ trained ผิด (ทั้งหมด 4 จาก 800 · เทียบกับเฉลยของชุดข้อมูล)

| id | ข้อความ | เฉลย (category/intent) | trained ตอบ | กลุ่มสาเหตุ |
|---|---|---|---|---|
| 16428 | how long until I obtain a restitution of money? | REFUND/get_refund | REFUND/check_refund_policy | หมวดถูก แต่เจตนาใกล้เคียงกันสับสน |
| 25118 | i dont know how i can check the eta of my last delivery | ORDER/track_order | DELIVERY/delivery_period | สับสนข้ามหมวด |
| 16228 | how long till I obtain a refund of money? | REFUND/get_refund | REFUND/check_refund_policy | หมวดถูก แต่เจตนาใกล้เคียงกันสับสน |
| 21728 | help creating account | ACCOUNT/registration_problems | ACCOUNT/create_account | หมวดถูก แต่เจตนาใกล้เคียงกันสับสน |

สรุปกลุ่มสาเหตุ (จัดจากคู่ เฉลย→ทำนาย ไม่ได้วิเคราะห์เชิงความหมายทุกข้อ):

- หมวดถูก แต่เจตนาใกล้เคียงกันสับสน: 3 แถว
- สับสนข้ามหมวด: 1 แถว

## ชุดวัดผลลับ (ดูด้วยตา)

ผู้ช่วย AI (Claude) ของผู้สอบอ่านข้อความครบ 200 ข้อความเทียบกับ `category`/`intent` ใน `results/quality/predictions.jsonl` · **ไม่พบรายการที่ตัดสินได้ว่าหมวดหรือเจตนาผิด** จึงไม่มี `id` ให้ระบุ (โจทย์ขออย่างน้อย 3) · ไม่ใส่ `id` ที่ไม่เชื่อว่าผิด

ข้อจำกัดที่เห็นใน `reply`: 189 จาก 200 รายการไม่จบด้วยเครื่องหมายจบประโยค (ข้อความถูกตัดราว 300 ตัวอักษร) · ไม่นับเป็นการจำแนกผิด

## Overfitting (train_loss เฉลี่ย 100 step ก่อนจุดวัด เทียบ val_loss ที่ step เดียวกัน)

เทรน 1.2 epoch (1200 step) · val_loss คำนวณจากตัวอย่าง validation 100 แถวทุก 100 step

| step | epoch | train_loss | val_loss |
|---:|---:|---:|---:|
| 100 | 0.1 | 0.740 | 0.232 |
| 200 | 0.2 | 0.238 | 0.196 |
| 300 | 0.3 | 0.208 | 0.184 |
| 400 | 0.4 | 0.202 | 0.176 |
| 500 | 0.5 | 0.196 | 0.174 |
| 600 | 0.6 | 0.186 | 0.166 |
| 700 | 0.7 | 0.185 | 0.162 |
| 800 | 0.8 | 0.184 | 0.163 |
| 900 | 0.9 | 0.183 | 0.161 |
| 1000 | 1 | 0.182 | 0.159 |
| 1100 | 1.1 | 0.162 | 0.159 |
| 1200 | 1.2 | 0.166 | 0.161 |

- train_loss เฉลี่ยลดจาก 0.740 เป็น 0.166 · val_loss ลดจาก 0.232 เป็น 0.161 · ต่ำสุดที่ step 1000 (0.159)
- val_loss จุดสุดท้ายสูงกว่าจุดต่ำสุด 0.002 · ช่องว่าง val_loss − train_loss ที่จุดสุดท้าย = -0.005 → ยังไม่เห็นสัญญาณ overfitting ชัดเจนในช่วงที่เทรน

## ข้อเสนอ

- เพิ่มตัวอย่างเทรนของคู่เจตนาที่สับสนในตารางข้างบน แล้ววัดซ้ำบน validation
- val_loss แทบคงที่ในช่วงท้าย: ถ้าเทรนรอบหน้าให้ตั้ง early stopping จาก val_loss เพื่อลดเวลาเช่า GPU
