# Data card

Source rows: 26872

License: Not specified in source dataset

## Category counts

- ACCOUNT: 5986
- CANCEL: 950
- CONTACT: 1999
- DELIVERY: 1994
- FEEDBACK: 1997
- INVOICE: 1999
- ORDER: 3988
- PAYMENT: 1998
- REFUND: 2992
- SHIPPING: 1970
- SUBSCRIPTION: 999

## จำนวนต่อหมวดของชุดที่ใช้จริง

> สร้างด้วย `tools/make_schema_files.py` จาก `split.json` และ `training.csv` หลังลบเครื่อง · ฉบับที่สร้างบนเครื่องเช่าอยู่ใน `DATA-CARD-original.md`

| category | train | validation |
|---|---:|---:|
| ACCOUNT | 1763 | 170 |
| CANCEL | 287 | 29 |
| CONTACT | 568 | 56 |
| DELIVERY | 601 | 57 |
| FEEDBACK | 575 | 55 |
| INVOICE | 620 | 64 |
| ORDER | 1184 | 114 |
| PAYMENT | 600 | 75 |
| REFUND | 910 | 97 |
| SHIPPING | 578 | 56 |
| SUBSCRIPTION | 314 | 27 |
| **รวม** | **8000** | **800** |

ข้อความที่เหมือนกันทุกตัวอักษรระหว่าง train กับ validation: 52 ข้อความ (ชุดข้อมูลต้นทางมีข้อความซ้ำข้ามแถว · การแบ่งใช้เลขแถวตามโจทย์)
