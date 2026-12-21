# CODE-REVIEW-B11 · ตรวจบล็อก B03–B07 (แทร็ก B · SupportTriage)

- **ขอบเขต:** `hw/app/web/` ส่วนที่บล็อก B03 (submit) · B04 (Dispatcher/Outbox/Test API) · B05 (`lib/rules.ts`) · B06 (`/results` override `/items/[id]` SSE) · B07 (`/report` CSV `/telemetry`) สร้าง
- **สเปกอ้างอิง:** `hw/docs/DESIGN.md` · `hw/docs/REQUIREMENTS.md` · `hw/docs/TEST-DATA.md` (และ FR-13 → `BUGS-SECRET.md` สำหรับ BUG_MODE)
- **ผู้ตรวจ/ผู้แก้:** B11 · yolo1 · 2026-12-21
- **ระดับ:** **สูง** = ทำให้ระบบเปิดไม่ได้ / ผิดสเปกที่ชุดผู้สอน V1–V17 ตรวจ / รั่วสิทธิ์ G12 / ชุดเทสแดง · **กลาง** = ผิดสเปกแต่กระทบจำกัด · **ต่ำ** = คุณภาพโค้ด ของค้างจากแทร็ก A
- **กติกาที่ใช้:** แก้ระดับสูงครบทุกข้อ · ระดับกลาง/ต่ำแก้เฉพาะที่แก้ได้ในบรรทัดเดียวและไม่เปลี่ยนพฤติกรรมอื่น · ไม่เพิ่มฟีเจอร์ · ไม่เปลี่ยน `data-testid` พอร์ต service หรือชื่อ field

## สรุป

| ระดับ | พบ | แก้แล้ว | ยังไม่แก้ |
|---|---|---|---|
| สูง | 4 | 4 | 0 |
| กลาง | 3 | 3 | 0 |
| ต่ำ | 6 | 1 | 5 |

ผลเทสหน่วยหลังแก้ (`cd hw/app/web && npx vitest run`): **Test Files 11 passed (11) · Tests 74 passed | 2 skipped (76)** · `npx tsc --noEmit` ผ่าน ไม่มี error · `npm run build` ผ่าน
(ก่อนแก้: 7 ไฟล์แดง: 4 เทสล้ม + `b11-review`/`postgres`/`override` โหลดไม่ขึ้น · `tsc` มี 5 error) · 2 เทสที่ข้ามคือบล็อก concurrency ที่ต้องมี `TEST_DATABASE_URL` (PostgreSQL จริง) ซึ่งเครื่องนี้ไม่มี

---

## ระดับสูง

### H1 · G6 ไม่ผูกกับ `BUG_MODE` → V17 จะเห็นแค่ 2 กติกาผิด แทนที่จะเป็น 3 · **แก้แล้ว**
- **ไฟล์:บรรทัด:** `web/lib/rules.ts:20` (เดิม `NORMAL_QUEUE_CAP = 200` คงที่) · `web/lib/rules.ts:61`
- **ปัญหา:** FR-13 + V17 กำหนดว่า `BUG_MODE=1` ต้องทำให้ 3 กติกาผิดที่ค่าขอบ ซึ่ง G6 เป็น 1 ในนั้น (เพดานรับเลื่อนไป 1 โดย `Retry-After` ยังคิดจากฐาน 200) แต่ B03 ตีความ DESIGN §6.1 ว่าเพดานคงที่ 200 จึงถอดส่วนนี้ออก ทั้งที่ §6.1 อธิบายเฉพาะโหมดปกติ ผลคือ `tests/rules.test.ts` แดง และ V17 จะได้แค่ 2 กติกาผิด
- **วิธีแก้:** ใช้ `NORMAL_QUEUE_CAP = 200 + MODE` เป็นเงื่อนไขรับ/ไม่รับ และเพิ่ม `G6_RETRY_BASE = 200` ให้ `retryAfterSeconds()` ใช้ (สูตรเดิม `max(60, ⌈(P+n−200)/8⌉×60)`) · `BUG_MODE=0` ทำงานเหมือนเดิมทุกค่าขอบ
- **เทส:** `tests/rules.test.ts` (BUG_MODE=0/1) · `tests/b11-review.test.ts` › H1 (ผ่าน PGlite: โหมด 0 P+n=201 → `{retry:60}` · โหมด 1 201 รับ, 202 → 60, 210 → 120)

### H2 · web และ mock-ai อ่าน `shared/mock_prefix.json` ไม่เจอใน container → `docker compose up` ใช้งานไม่ได้ (V1) · **แก้แล้ว**
- **ไฟล์:บรรทัด:** `web/lib/text.ts:5` (`join(process.cwd(), '../shared/mock_prefix.json')`) · `mock-ai/server.py:12` (`Path(__file__).parent.parent / "shared"`) · `docker-compose.yml` (เดิม `build: ./web` และ `build: ./mock-ai`) · `web/Dockerfile` · `mock-ai/Dockerfile`
- **ปัญหา:** DESIGN §6.1 ให้เก็บ regex ส่วนนำไว้ที่เดียวคือ `hw/app/shared/mock_prefix.json` แต่ build context ของทั้ง 2 image ไม่มีโฟลเดอร์ `shared/` เลย ในภาพ web ที่ `WORKDIR /app` ไฟล์ที่โค้ดอ่านคือ `/shared/mock_prefix.json` ซึ่งไม่มีอยู่ ผลคือ `lib/text.ts` throw ตั้งแต่ตอนโหลดโมดูล ทำให้ `/api/submit` ตอบ 500 ทุกครั้ง ส่วน mock-ai (`/app/server.py`) จะ throw ตอน import แล้ว uvicorn ไม่ขึ้น nginx จึงไม่มี upstream ให้ส่งงานต่อ
- **วิธีแก้:** ตั้ง build context ของ `web`, `mock-ai-0`, `mock-ai-1` เป็น `hw/app` (`context: .` + `dockerfile: web/Dockerfile` / `mock-ai/Dockerfile`) แล้วให้ Dockerfile ทั้งคู่มี `COPY shared /shared` และปรับ path ของ COPY อื่นให้ตรงกับ context ใหม่ · เพิ่ม `hw/app/.dockerignore` (กัน `.env`, `node_modules`, `.next`, `__pycache__`, `logs`, `dashboard`, `ai` ไม่ให้เข้า context) · โค้ด web/mock ไม่ต้องแก้ · ชื่อ service และพอร์ตเท่าเดิม
- **การยืนยัน:** Docker บนเครื่องนี้รัน container ไม่ได้ (runc/rosetta `failed to open elf`) จึง build ภาพเต็มไม่ได้ · ใช้วิธี build ภาพที่มีแต่ COPY จาก context ใหม่แล้ว `docker export` ดูไฟล์: มี `/shared/mock_prefix.json`, `/app/package.json`, `/m/server.py` ส่วน `node_modules`/`.next`/`.env` ไม่เข้า · `docker compose config` ผ่าน · `tests/b11-review.test.ts` › H2 ตรวจ compose/Dockerfile/path แบบ static · **ต้องให้ B12 ยืนยันด้วย `docker compose up -d --build` จริง**

### H3 · admin1 เปิด `/items/:id` เห็นข้อความลูกค้าได้ (G12 · NFR-05) · **แก้แล้ว**
- **ไฟล์:บรรทัด:** `web/middleware.ts:28` (เดิมไม่มีกฎสำหรับ `/items/` จึงตกไป `NextResponse.next()` ทุกบทบาท) · `web/app/items/[id]/page.tsx:12` · `web/app/api/items/[id]/stream/route.ts:17`
- **ปัญหา:** ตาม G12 ผู้ดูแลระบบเข้าได้แค่ `/telemetry` แต่ `/items/[id]` ตรวจแค่ว่าล็อกอินแล้วหรือยัง ส่วน `visibleUnit(admin)` คืนค่า `null` (= เห็นทุกหน่วย) ผลคือ admin1 เปิดหน้า `/items/1` แล้วเห็น `text_raw` และ reply ได้ ส่วน route SSE ได้ middleware กันไว้ แต่ใน route เองไม่ได้ตรวจบทบาทซ้ำ
- **วิธีแก้:** middleware ให้ `/items/` ใช้กฎเดียวกับ `/results` (staff/reviewer) · หน้า `/items/[id]` เปลี่ยนไป `/login` เมื่อ `!canAccess(user,'results')` · route stream ตอบ 403 เมื่อ `!canAccess(user,'results')` (ตรวจซ้ำในตัว route ไม่พึ่ง middleware อย่างเดียว)
- **เทส:** `tests/b11-review.test.ts` › H3 (admin → 307 `/login` และ stream 403 · staff1/reviewer1 ยังเข้า `/items/1` ได้ · admin ยังเข้า `/telemetry` ได้)

### H4 · ชุดเทสหน่วยแดง / `tsc --noEmit` แดง จากเทสค้างของแทร็ก A และ timeout · **แก้แล้ว**
- **ไฟล์:บรรทัด:** `web/tests/b11-review.test.ts:1-77` (เดิม import `lib/submit-rules` `lib/answer` ทดสอบรูป/กล่อง CBC) · `web/tests/postgres.test.ts:1-109` (เดิมใช้ `insertBatch` ที่ไม่มีแล้ว ไฟล์ `.jpg` และคอลัมน์ `filename` `rbc`) · `web/vitest.config.ts:8`
- **ปัญหา:** 2 ไฟล์นี้โหลดไม่ขึ้นเพราะอ้างโมดูลและคอลัมน์ของแทร็ก A ทำให้เทส Outbox (G4 G5 G6 ผ่าน DB) ไม่ได้รันเลย · `migrate` `seed` `report` `override` ผ่านเมื่อรันทีละไฟล์ แต่ล้มด้วย timeout 5 วินาทีเมื่อรันพร้อมกัน เพราะ PGlite ใช้เวลาเริ่มนานตอนรันขนาน
- **วิธีแก้:** เขียน `b11-review.test.ts` ใหม่เป็นเทสถดถอยของ H1–H3, M1 · port `postgres.test.ts` มาใช้ `insertTextBatch` ข้อความ และ `Answer` ของแทร็ก B (คงเจตนาเดิม: G6 199/200/201, Retry-After 60/120, ด่วนไม่นับ · G4 ด่วน 4 → ปกติ 1 + `seq` 1–7 + paused · G5 seq คงที่ ERROR ครั้งที่ 3 + upstream/request_id) · ตั้ง `testTimeout`/`hookTimeout` 30 วินาที

---

## ระดับกลาง

### M1 · ตัดบรรทัดว่างท้ายทุกบรรทัด แทนที่จะตัดเฉพาะบรรทัดเดียวที่เกิดจาก Enter สุดท้าย (DESIGN §6.1 ข้อ 1) · **แก้แล้ว**
- **ไฟล์:บรรทัด:** `web/lib/text.ts:14` (เดิมใช้ `while (...) lines.pop()`)
- **ปัญหา:** `"where is it\n\n"` ถูกรับ ทั้งที่ §6.1 ให้ตัดแค่บรรทัดว่างท้ายสุดที่เกิดจาก Enter ครั้งสุดท้าย บรรทัดว่างอื่นต้องปฏิเสธ (คอมเมนต์ในโค้ดเองก็เขียนว่า "exactly one")
- **วิธีแก้:** เปลี่ยน `while` เป็น `if` (ตัด 1 บรรทัด) · เทส `b11-review.test.ts` › M1 (`\n` และ `\r\n` ท้าย 1 ครั้งรับ · `\n\n` ปฏิเสธ)

### M2 · `build-stamp` ของ `/login` `/submit` แสดงเวลาตอน build ไม่ใช่เวลาเซิร์ฟเวอร์ (DESIGN §7 ส่วนที่ 4 · FR-11) · **แก้แล้ว**
- **ไฟล์:บรรทัด:** `web/app/layout.tsx:5`
- **ปัญหา:** ผล `next build` แสดงว่า `/login` และ `/submit` เป็นหน้า static (○) ข้อความ `new Date().toISOString()` ในหน้าเหล่านี้จึงค้างที่เวลา build
- **วิธีแก้:** `export const dynamic = 'force-dynamic'` ใน root layout · build ใหม่แล้วทั้ง 2 หน้าเป็น ƒ (dynamic)

### M3 · ค่าเริ่มต้นใน layout ยังเป็นของแทร็ก A (`STUDENT_TAG` `hw-76a-vul8gd` · ชื่อ BloodCount) · **แก้แล้ว**
- **ไฟล์:บรรทัด:** `web/app/layout.tsx:3,7` · `web/app/page.tsx:2` · `web/app/login/page.tsx:16`
- **ปัญหา:** ถ้าไม่ตั้ง env `STUDENT_TAG` (เช่นรัน `npm run dev` นอก compose) build-stamp จะแสดงป้ายของอีกแทร็ก ส่วน title และหัวข้อหน้ายังเป็น BloodCount
- **วิธีแก้:** ค่าเริ่มต้น `hw-76b-g4jy8g` และเปลี่ยนชื่อเป็น SupportTriage (ไม่แตะ `data-testid`)

---

## ระดับต่ำ (ยังไม่แก้ · แนะนำให้เก็บในรอบ cleanup)

| # | ไฟล์:บรรทัด | ปัญหา | วิธีแก้ที่แนะนำ |
|---|---|---|---|
| L1 | `web/lib/dispatcher.ts:132` | พอได้ `[DONE]` แล้ว `break` ออกจาก loop โดยไม่ `reader.cancel()` ทำให้ socket ไป upstream ค้างจนกว่า GC จะเก็บ (ใช้ worker 10 ตัว ผลกระทบน้อย) | เรียก `await reader.cancel().catch(() => {})` หลัง loop |
| L2 | `web/lib/dispatcher.ts:5,27` | `Claimed.filename` เป็นของค้างจากแทร็ก A (เก็บค่าเดียวกับ `textRaw`) | ลบ field นี้ (ตอนนี้ไม่มีเทสใช้แล้ว) |
| L3 | `web/lib/answer.ts:1-10` | โมดูล `answerFromDetect` (RBC/WBC) เป็น dead code จากแทร็ก A ไม่มีที่ไหน import แล้ว | ลบไฟล์ |
| L4 | `web/lib/auth.ts:7` · `web/middleware.ts:3` · `web/lib/db.ts:75,82` | ชื่อ cookie `bloodcount_session` · key `bloodcount.pg` · DATABASE_URL ค่าเริ่มต้น `bloodcount` (compose ส่ง `DATABASE_URL` มาเอง จึงยังทำงานได้) | เปลี่ยนเป็นชื่อของ SupportTriage พร้อมกันทุกจุด รวมถึงเทส `b11-review` ด้วย (เป็นงานของ B02) |
| L5 | `web/app/telemetry/page.tsx:6` | หน้า `/telemetry` ไม่ได้ตรวจ session/บทบาทเอง อาศัย middleware อย่างเดียว | ตรวจ `canAccess(user,'telemetry')` ในหน้าเหมือนที่ `/report` ทำ |
| L6 | `web/app/api/items/[id]/stream/route.ts:21` | staff ขอ id ที่ไม่มีอยู่ ได้สตรีม `final {status:'NOT_FOUND'}` แทนที่จะได้ 404 | ตอบ 404 เมื่อ `own` เป็น undefined |

---

## จุดที่ตรวจแล้วตรงสเปก (ไม่พบปัญหา)
- **B03 · G1 G2 G3 G6 (§6.1):** แยกบรรทัดด้วย `\n` (ตัด `\r`) · trim → ตัดส่วนนำด้วย regex จาก `shared/mock_prefix.json` → trim → L นับเป็น code point · ตรวจ G1/G2/G3 ก่อนแตะ DB · `pg_advisory_xact_lock(42)` นับ P (เฉพาะงานปกติ QUEUED+PROCESSING) ใน transaction เดียวกับ INSERT · ชุดด่วนไม่นับใน P · 429 + `Retry-After` · ข้อความที่ส่ง upstream คือบรรทัดหลัง trim รวมส่วนนำ · `item_no` เริ่มที่ 1 · `data-testid` ของ `/submit` ครบ
- **B04 · G4 (§6.2):** `lib/selection.ts` ตรงกับ pseudo-code (มีด่วนรอ = ด่วนที่ถึงเวลา · มีปกติรอ = ปกติทุกแถวรวมที่รอลองใหม่ · streak 4) · ใช้ lock 43 + `FOR UPDATE SKIP LOCKED` · `seq = COALESCE(seq, next_seq++)` · bigint แปลงเป็น number (`types.setTypeParser(20)`) จึงไม่เกิดปัญหาต่อ string · paused ไม่หยิบงาน · reset ล้างตารางและตั้งค่า state ตาม §6.2 โดยคง users ไว้
- **B04 · G5 (§6.3) และสตรีม (§5):** HTTP ≠ 200, timeout 60 วิ (`AbortSignal.timeout` ครอบถึงการอ่าน body) และสตรีมขาดก่อน `[DONE]` → ลองซ้ำ, `next_try_at +1s`, ล้าง `reply_partial` · ครบ 3 ครั้ง → `ERROR` · JSON ผิด → `ERROR` ทันที · ส่ง `X-Attempt` · request body ตรง §5.1 · `conf_pct` = `floor(exp(Σ logprob)×100)` คิดเฉพาะ token ของค่า category · `ttft_ms` นับถึง chunk แรกที่มีข้อความ · `upstream_stats` จัดการ header หลายที่อยู่ตาม §6.4
- **B05 · R1–R4 G7:** `classifyAnswer` ให้ผลตรงทุกแถวใน TEST-DATA ส่วน 2 (หมวดเงินใช้ R1 ไม่ใช้ R2 · R3 ใช้กับทุกหมวด · ลำดับความรุนแรง INVALID > ALERT > WARN) · `BUG_MODE` อ่านที่ `lib/rules.ts` ไฟล์เดียว
- **B06:** `/results` เรียงใหม่อยู่บน ไม่แบ่งหน้า และ staff เห็นเฉพาะหน่วยตัวเอง · `data-*` ครบตาม §7 ส่วนที่ 4 · `override-open` มีเฉพาะ reviewer และเฉพาะรายการ OK/WARN/ALERT/INVALID · G8 นับ code point หลัง trim ≥ 10 · ตาราง `overrides` เพิ่มได้อย่างเดียว ไม่แตะ `original_status` · SSE ส่ง event `draft` ทุกครั้งที่ reply_partial เปลี่ยน (poll 100 ms) และ event `final` เมื่อได้สถานะสุดท้าย · มี `data-ttft-ms`
- **B07:** G9 ใช้เลขจำนวนเต็มปัดครึ่งขึ้น (2/3 → 66.7 · 1/2000 → 0.1) · G10 `< 600` (หน่วย 1/10 %) · total = 5 สถานะสุดท้าย · ใช้สถานะหลังแก้ผล · นับตาม `local_date` Asia/Bangkok · CSV หัว 9 คอลัมน์ตรงกับ `report-row` · `/telemetry` แสดง `pending` = P และกฎ `data-state` ตรง §6.4 · ไม่แสดงข้อความลูกค้า

## ไฟล์ที่แก้
`web/lib/rules.ts` · `web/lib/text.ts` · `web/middleware.ts` · `web/app/items/[id]/page.tsx` · `web/app/api/items/[id]/stream/route.ts` · `web/app/layout.tsx` · `web/app/page.tsx` · `web/app/login/page.tsx` · `web/Dockerfile` · `mock-ai/Dockerfile` · `docker-compose.yml` · `.dockerignore` (ใหม่) · `web/vitest.config.ts` · `web/tests/b11-review.test.ts` (เขียนใหม่) · `web/tests/postgres.test.ts` (port)

## ผลตรวจยืนยัน B11 (2026-12-21)

- **ผล:** ผ่านเกณฑ์ B11; ไม่พบข้อแก้ไขค้างในขอบเขต B03–B07 หลังตรวจโค้ดรอบแก้ไข
- **เทสหน่วย:** รัน `npm test -- --run` ใน `hw/app/web` — 11 ไฟล์ผ่าน, 74 ผ่าน, 2 ข้ามเพราะต้องใช้ `TEST_DATABASE_URL`/PostgreSQL จริง
- **data-testid / data-*:** เทียบสัญญาใน DESIGN §7 และ FR-01–FR-09 กับหน้าและคอมโพเนนต์แล้ว ชื่อและแอตทริบิวต์ตรงกัน
- **กติกา:** ตรวจ G1–G12, R1–R4 ที่ TEST-DATA ระบุ รวม `BUG_MODE=1`; G2 ตรวจความยาวข้อความหลังตัดส่วนนำ ไม่มีการตรวจ magic bytes
- **G4 หลาย worker:** `claimOne` ครอบการเลือกและเปลี่ยนสถานะด้วย advisory transaction lock และล็อกแถวก่อน claim จึงไม่เลือกแถวเดียวกันซ้ำ
- **service/port:** compose คงชื่อ `web`, `db`, `nginx`, `mock-ai-0`, `mock-ai-1`; พอร์ต `3430` และ `8080` ตรง DESIGN §7
- **Docker runtime:** ตรวจ compose และเส้นทางไฟล์ประกอบแบบ static แล้ว แต่ host นี้รัน container ไม่ได้; การยืนยัน `docker compose up -d --build` จริงยังเป็นงาน B12 ตามที่ระบุใน H2

ข้อเสนอแนะระดับต่ำ L1–L6 ในรายงานเดิมเป็นรายการ cleanup ที่ไม่ขัดเกณฑ์ B11 และไม่ขวางการผ่านครั้งนี้
- **Secret scan:** targeted scan of B03–B07 source/config found no recognized credential token or private-key pattern. Repository-wide `tools/secret_scan.sh` could not run as designed because this workspace has no Git metadata (`git rev-parse` fails); `.env.example` contains only the documented mock/dev values.
