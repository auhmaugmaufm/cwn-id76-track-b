# PROMPTS · พรอมต์ที่ใช้จริงในแต่ละขั้น

## A1–A4 · Requirement และ Design (19 ธ.ค. 2569)
- ผู้เขียน: Claude Code (Claude Opus 5.5) บนเครื่องผู้ใช้ · ไม่ได้ผ่าน agent-team (ระยะ A เป็นเอกสาร ไม่ใช่โค้ด)
- พรอมต์ของผู้ใช้:

```text
คุณเขียนพวก spec ดีกว่า งานนั้นน่าจะเผา token ได้อยู่บ้าง พวก spec requirement ต่าง ๆ อะ ทำ follow เลย
หากอ้างอิง lab อื่น ๆ ก็ไปศึกษาแล้วเอามาใช้ได้เลย
```

- ขอบเขตที่สั่งตามแผนงาน (PLAN.md ขั้น P2): อ่านโจทย์กลาง + ข้อ 5 SupportTriage (problems/05_supporttriage.md) หัวข้อ 1.1 แล้วเขียน
  `docs/USER-STORIES.md` (≥ 15 เรื่อง · Must/Should/Could · อ้างบทพูดพร้อมเลขบรรทัด) ·
  `docs/REQUIREMENTS.md` (FR · BR G1–G12 + R1–R4 พร้อมค่าขอบ 3 จุดคัดจากโจทย์ตรงตัว · NFR ≥ 6 · ตาราง Story → Req) ·
  `docs/DESIGN.md` (Mermaid 4 ภาพ · API contract · Outbox/Dispatcher G3–G6 · ข้อกำหนดของเว็บ 5 ส่วน) ·
  `docs/TEST-DATA.md` · `docs/BUGS-SECRET.md` (3 บั๊กที่ค่าขอบในกลุ่ม R1–R4 / G3–G6)
- แม่แบบรูปแบบเอกสาร: `05_Final_Homework/example/B_beandoctor/docs/`
- ตรวจด้วย `python3 hw/tools/check_docs.py` (ผลเก็บใน `results/answers/A-check_docs.txt`)

## P3 · แผนแทร็ก B (21 ธ.ค.)
- สร้าง `hw/plan/blocks.json` จาก template `blocks-b.json` (ไม่แก้เนื้อหา)
- สร้าง `hw/plan/PLAN.md` ด้วยสคริปต์ที่คำนวณตารางและเส้นทางวิกฤตจาก blocks.json (ไม่พิมพ์ตัวเลขเอง)
- ภาพ `dag.png` `gantt-plan.png` จาก `make_plan_charts.py` · ตรวจด้วย `check_plan.py` = 11/11 PASS
- สกิล dag-planner ยังไม่ได้รันตรวจลำดับ (ค้างไว้ ทำได้ภายหลังผ่าน container)
