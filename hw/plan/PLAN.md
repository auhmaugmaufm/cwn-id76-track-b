# แผน · แทร็ก B

> สร้างจาก `hw/plan/blocks.json` โดยสคริปต์ ไม่พิมพ์ตัวเลขเอง (กติกาส่วน 3 ข้อ 3)

## 1. ตารางบล็อก (12 แถว)
| id | title | size | เวลาตามแผน (นาที) | depends_on | skill | บัญชีที่ทำ |
|---|---|---|---|---|---|---|
| B01 | DB schema + migrate + seed 4 บัญชี | S | 30 | — | cyolo | cyolo1 |
| B02 | Auth + สิทธิ์ G12 + build-stamp + /api/health | M | 60 | B01 | cyolo | cyolo1 |
| B03 | Submit + G1 G2 G3 G6 (429 + Retry-After) | M | 60 | B02 | cyolo | cyolo1 |
| B04 | Dispatcher Outbox G4 G5 + Test API | L | 120 | B03 | cyolo | cyolo1 |
| B05 | กติกา R1–R4 + G7 + BUG_MODE (lib/rules.ts) | S | 30 | B01 | cyolo | cyolo1 |
| B06 | /results + override G8 + /items/[id] SSE reply-draft | M | 60 | B04, B05 | yolo | yolo1 |
| B07 | /report G9–G11 CSV + /telemetry | M | 60 | B06 | yolo | yolo1 |
| B08 | NGINX least_conn + mock-ai-0/1 + docker-compose | M | 60 | — | cyolo | cyolo1 |
| B09 | ai/train + ai/eval + score_val + เทสหน่วย | L | 120 | — | vastai | cyolo1 |
| B10 | ai/serve + loadgen + summarize + dashboard + RUNBOOK-GPU | L | 120 | B08, B09 | vastai | cyolo1 |
| B11 | review: cyolo1 ตรวจ B03–B07 เทียบ DESIGN.md | S | 30 | B07 | agent-team | worker yolo1 · reviewer cyolo1 |
| B12 | e2e Playwright V1–V17 smoke | M | 60 | B08, B11 | yolo | yolo1 |

รวมเวลาตามแผนทุกบล็อก = 810 นาที (ไม่นับที่ขนาน)

## 2. ลำดับ DAG และเส้นทางวิกฤต
- เส้นทางวิกฤต: B01 → B02 → B03 → B04 → B06 → B07 → B11 → B12
- ความยาวเส้นทางวิกฤต = **480 นาที** (ภาพ `dag.png` และ `gantt-plan.png` สร้างจาก `make_plan_charts.py`)

## 3. บล็อกเสี่ยงที่สุด
- **B04 Dispatcher Outbox G4 G5 + Test API (L)** · เหตุผล: กติกาด่วน 4 : 1 + ลองซ้ำ + หลาย worker หยิบงานพร้อมกันได้ผิดง่าย และกระทบ V9 V10 V11 V16 พร้อมกัน
- การลดเสี่ยง: เทสหน่วยของการเลือกงาน (ด่วน/ปกติ, has_normal, next_try_at) ก่อนเริ่ม E2E และ B11 review ตรวจเทียบ DESIGN.md

## 4. What-if: yolo1 โควตาหมดระหว่าง B06
- agent-team router ย้าย B06 B07 B12 ไป cyolo1 · ตามกติกาโควตา (PLAN.md ส่วน 4.1) ต้องหยุดรับงาน yolo1 ที่ 80%
- ผลกระทบ: งานเอกสาร P6 ช้าลงราว 30% · ใช้วันสำรอง 22 ธ.ค.

## 5. ภาพ
- `dag.png` (DAG ของบล็อก) · `gantt-plan.png` (เวลาตามแผน)
