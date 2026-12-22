# REPORT · แผน vs จริง · แทร็ก B

> สร้างด้วย `tools/make_report.py` จาก `agent-team/ledger.jsonl` `agent-team/state.json` `plan/blocks.json` `plan/PLAN.md`

บล็อก B01–B12 ใช้ run หลัก `20261221-192944-gpyb` · รอบ review ที่บันทึกใน ledger: B11#r1, B11#w1

| บล็อก | ขนาด | แผน (นาที) | จริง (นาที) | เริ่ม→จบ (นาที) | รอบเรียก | input tok | output tok | worker |
|---|---|---:|---:|---|---:|---:|---:|---|
| B01 | S | 30 | 2.2 | 0.0→2.2 | 1 | 538955 | 4889 | cyolo1/gpt-6-luna |
| B02 | M | 60 | 1.3 | 2.2→3.5 | 1 | 257068 | 2569 | cyolo1/gpt-6-luna |
| B03 | M | 60 | 3.4 | 3.5→6.9 | 1 | 1332146 | 7703 | cyolo1/gpt-6-luna |
| B04 | L | 120 | 5.2 | 6.9→12.1 | 1 | 1355524 | 12513 | cyolo1/gpt-6-luna |
| B05 | S | 30 | 2.0 | 2.2→4.2 | 1 | 996740 | 4945 | cyolo1/gpt-6-luna |
| B06 | M | 60 | 1.1 | 12.1→13.2 | 1 | 18 | 6984 | yolo1/sonnet |
| B07 | M | 60 | 0.7 | 13.2→13.8 | 1 | 16 | 4266 | yolo1/sonnet |
| B08 | M | 60 | 2.2 | 0.0→2.2 | 1 | 341035 | 5504 | cyolo1/gpt-6-luna |
| B09 | L | 120 | 3.7 | 0.0→3.7 | 1 | 832800 | 10240 | cyolo1/gpt-6-luna |
| B10 | L | 120 | 11.4 | 3.7→15.1 | 1 | 3235567 | 32256 | cyolo1/gpt-6-luna |
| B11 | S | 30 | 11.6 | 13.8→25.4 | 2 | 711264 | 44134 | cyolo1/gpt-6-luna, yolo1/opus |
| B12 | M | 60 | 2.2 | 25.4→27.6 | 1 | 24 | 18996 | yolo1/sonnet |

## บล็อกที่คลาดจากแผนมากที่สุด

- **B09** (ขนาด L): แผน 120 นาที จริง 3.7 นาที ต่าง -116.3 นาที · เหตุ: แผนประเมินตามขนาดงานของคน (S/M/L) แต่ agent ทำบล็อกนี้จบใน 1 ครั้งเรียก (output 10240 token) ทุกบล็อกขนาด L จึงเร็วกว่าแผนมาก
- **B11** ใช้เวลาใกล้หรือเกินแผนที่สุด: แผน 30 นาที จริง 11.6 นาที · เหตุ: เป็นบล็อก review ที่วนแก้ 2 ครั้งเรียก (งานและตรวจสลับกัน) มากกว่าบล็อกอื่นที่เรียกครั้งเดียว
- รอบหน้า: ประเมินบล็อกเขียนโค้ดจากเวลาจริงในตารางนี้ และเผื่อเวลาให้รอบ review ตามจำนวนรอบแทนขนาดงาน

เวลาจริงของ run หลัก (wall-clock): **27.6 นาที** เทียบเส้นทางวิกฤตตามแผน 480 นาที (ผลรวมแผนรายบล็อก 810 นาที)

![gantt-actual](gantt-actual.png)

## ทุก run ที่ใช้ (ledger.jsonl)

| run | ครั้ง | สำเร็จ | input tok | output tok | เวลารวม (วิ) |
|---|---:|---:|---:|---:|---:|
| 20261221-192944-gpyb | 13 | 13 | 9601157 | 154999 | 2812 |
| 20261221-201020-ckin | 5 | 5 | 2933349 | 66587 | 1109 |
| 20261221-204510-igxa | 1 | 1 | 327074 | 4002 | 94 |
| 20261221-212505-jflc | 1 | 1 | 246450 | 3491 | 77 |
| 20261221-212916-zkad | 1 | 1 | 796851 | 19567 | 385 |
| **รวม** | 21 | 21 | 13904881 | 248646 | 4477 |

## ตามบัญชี

| บัญชี | ครั้ง | input tok | output tok |
|---|---:|---:|---:|
| cyolo1 | 15 | 13904721 | 146885 |
| yolo1 | 6 | 160 | 101761 |

หมายเหตุ token: input tok ตามที่แต่ละ CLI บันทึก · ของ Codex รวมส่วนที่อ่านจาก cache (13135423 token) ส่วนของ Claude ไม่รวม จึงเทียบข้ามบัญชีตรง ๆ ไม่ได้

## รายการที่แก้เองหลังทดสอบ (นอก agent-team · โดยผู้ควบคุมเซสชัน)

- P4: `train.py` (per_device_eval_batch_size=1 · val_metric = macro-F1 ของ category บน validation ไม่เกิน 40 แถว · ตัด max_steps ด้วย callback ที่ step 20 + constant_with_warmup · train-config เพิ่ม lora_rank epochs batch_size learning_rate) · `RUNBOOK-GPU.md` เขียนใหม่โดย agent-team run แยก (ฉบับแรกขาด recorder/evidence/credit)
- P6: `exploration/common.mjs` (รอ redirect หลัง login) · `charter-4.mjs` (ใช้ reviewer1 override) · `tc.spec.ts` (ดู `test/failure-classification.json`) · `TC-LB-2` รอ 35 วิ · เพิ่ม `test/tools/make_bug_summary.py` `merge_bug1.py`
- P5 (บนเครื่องเช่า): `uv pip install -U brotli` · `apt-get install gcc g++ python3-dev` · train ใช้ `CUDA_VISIBLE_DEVICES=0` · `train.py` collate เอง · eval 100 แถว/100 step · `run_failover.py` kill PID ทุกตัวบน GPU1 · `run_load.sh` เพิ่ม `pkill -9 -f "VLLM::EngineCore"` · `training.csv` ใช้ `item['id']` · เพิ่ม `web_batch.py` `e2e_report.py` · เพิ่ม val eval (`--validation`)
- P7: `tools/build_serving_summary.py` `make_p7_docs.py` `make_report.py` `make_delivery.py` `selfcheck.py`

## ข้อบกพร่องระหว่างทาง (รายงานตามจริง)

- setup บนเครื่องเช่าล้มหลายรอบ (brotli · ไม่มี gcc · DataParallel) → เทรนเริ่มใหม่ 4 ครั้ง เสียราว 25 นาที (ตามบันทึกของผู้ควบคุมเซสชัน ไม่ได้คำนวณจากไฟล์ดิบ)
- train ใช้ GPU เดียว ไม่ใช่ 2 GPU
- `fuser` ไม่ฆ่า vLLM EngineCore → load รอบแรกล้ม · แก้แล้วรันใหม่
- failover มีสตรีมขาดตอนปิด GPU1 ทำให้ความจุ failover = 0 ตามเกณฑ์ (ดู `results/serving/SERVING.md`)
- `gpu-failover.gif` ตัวแรกส่งเว็บก่อน kill → อัดใหม่หลัง failover run ขณะ 8002 ยัง down (ไม่ใช่ระหว่างช่วง 90 วิ)
- val eval รอบหลังรันโดยไม่มี dashboard capture (ตั้ง PHASE=serve) · เฟรม eval จึงมีน้อย
- ความจุ c1 ต่ำเพราะตั้ง max-num-seqs 1
- ไม่มี Billing CSV จากหน้าเว็บ ใช้ใบแจ้งหนี้จาก API (ดู `results/cost.md`)
- รอบ TC แรกมีข้อที่ล้มจากสคริปต์/แผนทดสอบ (ไม่ใช่เว็บ · ดู `test/failure-classification.json`)
