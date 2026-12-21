/**
 * Smoke spec V1–V17 (DESIGN.md §7 ส่วนที่ 5) · ข้อมูลตาม docs/TEST-DATA.md · ต้องมีเว็บรันจริง (docker compose up -d --build)
 *
 * ตัวแปรแวดล้อม
 *   BASE_URL      เว็บหลัก (ค่าเริ่ม http://127.0.0.1:3430) → ใน playwright.config.ts
 *   TEST_KEY      ค่า X-Test-Key (ค่าเริ่ม hw-test-key)
 *   NGINX_LOG     path ของ nginx_access.log (ค่าเริ่ม ../app/logs/nginx_access.log) · V15 ข้ามการตรวจ log ถ้าไม่มีไฟล์
 *   COMPOSE_DIR   โฟลเดอร์ docker-compose.yml (ค่าเริ่ม ../app) · V16 ใช้ `docker compose stop mock-ai-1`
 *   SKIP_DOCKER=1 ข้าม V16
 *   BUG_BASE_URL  เว็บอีก instance ที่ BUG_MODE=1 · ไม่ตั้ง → V17 ถูกข้าม
 */
import { test, expect, type Browser, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { R1, R2, R3, R4, G7, lines, type Case } from './fixtures';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:3430';
const TEST_KEY = process.env.TEST_KEY || 'hw-test-key';
const PASSWORD = 'Hw-test-pass';
const STUDENT_TAG = 'hw-76b-g4jy8g';
const NGINX_LOG = process.env.NGINX_LOG || path.resolve(__dirname, '..', '..', 'app', 'logs', 'nginx_access.log');
const COMPOSE_DIR = process.env.COMPOSE_DIR || path.resolve(__dirname, '..', '..', 'app');
const FINAL = ['OK', 'WARN', 'ALERT', 'INVALID', 'ERROR'];

type Row = { item: string; unit: string; urgent: string; status: string; originalStatus: string; seq: string; attempts: string; upstream: string; requestId: string };

// ───────── Test API ─────────
async function testApi(base: string, p: string, body?: unknown): Promise<void> {
  const res = await fetch(`${base}${p}`, {
    method: 'POST',
    headers: { 'X-Test-Key': TEST_KEY, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  expect(res.status, `POST ${p}`).toBe(200);
}
const reset = (base = BASE) => testApi(base, '/api/test/reset');
const pause = (paused: boolean, base = BASE) => testApi(base, '/api/test/dispatcher', { paused });

// ───────── UI helpers ─────────
async function login(browser: Browser, username: string, base = BASE, password = PASSWORD): Promise<Page> {
  const ctx = await browser.newContext({ baseURL: base });
  const page = await ctx.newPage();
  await page.goto('/login');
  await page.getByTestId('login-username').fill(username);
  await page.getByTestId('login-password').fill(password);
  await page.getByTestId('login-submit').click();
  await page.waitForURL(u => !u.pathname.startsWith('/login'));
  return page;
}

type SubmitResult = { status: number; retryAfter: string | null; error: string };

/** ส่งชุดผ่านหน้า /submit (1 บรรทัด = 1 ข้อความ) · คืน status ของ POST /api/submit และข้อความ submit-error */
async function submitUi(page: Page, ls: string[], urgent = false): Promise<SubmitResult> {
  await page.goto('/submit');
  await page.getByTestId('submit-text').fill(ls.join('\n'));
  const box = page.getByTestId('submit-urgent');
  if (urgent) await box.check(); else if (await box.isChecked()) await box.uncheck();
  const respPromise = page.waitForResponse(r => r.url().includes('/api/submit') && r.request().method() === 'POST', { timeout: 15_000 });
  await page.getByTestId('submit-send').click();
  let status = 0; let retryAfter: string | null = null;
  try { const r = await respPromise; status = r.status(); retryAfter = r.headers()['retry-after'] ?? null; } catch { /* ไม่มีคำขอ (หน้าเว็บดักเอง) */ }
  await page.waitForTimeout(300);
  const error = ((await page.getByTestId('submit-error').textContent({ timeout: 3000 }).catch(() => '')) || '').trim();
  return { status, retryAfter, error };
}

/** ส่งชุดตรงที่ API ด้วย fetch ในหน้า (ใช้ cookie ของผู้ใช้ · เร็วเมื่อส่งหลายชุด) */
async function submitApi(page: Page, ls: string[], urgent = false): Promise<{ status: number; retryAfter: string | null }> {
  return page.evaluate(async ({ ls, urgent }) => {
    const r = await fetch('/api/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lines: ls, urgent }) });
    return { status: r.status, retryAfter: r.headers.get('Retry-After') };
  }, { ls, urgent });
}

async function rows(page: Page): Promise<Row[]> {
  await page.goto('/results');
  return page.getByTestId('result-row').evaluateAll(els => els.map(e => {
    const d = (e as HTMLElement).dataset;
    return { item: d.item ?? '', unit: d.unit ?? '', urgent: d.urgent ?? '', status: d.status ?? '', originalStatus: d.originalStatus ?? '', seq: d.seq ?? '', attempts: d.attempts ?? '', upstream: d.upstream ?? '', requestId: d.requestId ?? '' };
  }));
}

/** รอจนมี ≥ n แถวที่ได้สถานะสุดท้าย แล้วคืนทุกแถว */
async function waitFinal(page: Page, n: number, timeout = 90_000): Promise<Row[]> {
  let last: Row[] = [];
  await expect.poll(async () => { last = await rows(page); return last.filter(r => FINAL.includes(r.status)).length; }, { timeout, intervals: [1000] }).toBeGreaterThanOrEqual(n);
  return last;
}

/** ส่ง 1 ชุดจากตาราง Case แล้วตรวจสถานะตาม data-item (ลำดับบรรทัด เริ่ม 1) */
async function expectCases(page: Page, cases: Case[]) {
  const res = await submitUi(page, cases.map(x => x.text));
  expect(res.status, res.error).toBe(201);
  const by = Object.fromEntries((await waitFinal(page, cases.length)).map(r => [r.item, r.status]));
  cases.forEach((x, i) => expect(by[String(i + 1)], `${x.tc} · ${x.text}`).toBe(x.status));
}

const rejected = (r: SubmitResult, code = 400) => { expect(r.status).toBe(code); expect(r.error).not.toBe(''); };

// ───────── V1–V14 ─────────
test.describe('V1–V14', () => {
  test.describe.configure({ mode: 'serial' });
  test.beforeEach(async () => { await reset(); });

  test('V1 health · ล็อกอิน 4 บัญชี · รหัสผิด · รายการไม่มีส่วนนำ → OK', async ({ browser, request }) => {
    const h = await request.get('/api/health');
    expect(h.status()).toBe(200);
    expect(await h.json()).toEqual({ status: 'ok' });

    for (const u of ['staff1', 'staff2', 'reviewer1', 'admin1']) {
      const p = await login(browser, u);
      await expect(p.getByTestId('build-stamp')).toContainText(STUDENT_TAG);
      await expect(p.getByTestId('build-stamp')).toContainText('mock');
      await p.context().close();
    }

    const bad = await browser.newContext({ baseURL: BASE });
    const bp = await bad.newPage();
    await bp.goto('/login');
    await bp.getByTestId('login-username').fill('staff1');
    await bp.getByTestId('login-password').fill('wrong-password');
    await bp.getByTestId('login-submit').click();
    await expect(bp.getByTestId('login-error')).not.toBeEmpty();
    expect(new URL(bp.url()).pathname).toMatch(/^\/login/);
    await bad.close();

    const s = await login(browser, 'staff1');
    const res = await submitUi(s, ['where is it']);
    expect(res.status, res.error).toBe(201);
    const got = await waitFinal(s, 1);
    expect(got[0]).toMatchObject({ item: '1', status: 'OK', unit: 'U1' });
    await s.context().close();
  });

  test('V2 R1 ค่าขอบ (conf ≥ 75 หมวดเงิน → ALERT)', async ({ browser }) => {
    await expectCases(await login(browser, 'staff1'), R1);
  });
  test('V3 R2 ค่าขอบ (conf < 60 → WARN)', async ({ browser }) => {
    await expectCases(await login(browser, 'staff1'), R2);
  });
  test('V4 R3 ค่าขอบ (reply_len < 20 → WARN)', async ({ browser }) => {
    await expectCases(await login(browser, 'staff1'), R3);
  });
  test('V5 R4 ค่าขอบ (L ≤ 4 หรือหมวดนอกรายการ → INVALID)', async ({ browser }) => {
    await expectCases(await login(browser, 'staff1'), R4);
  });
  test('V6 G7 ใช้ความรุนแรงสูงสุดเมื่อหลายกติกาเข้า', async ({ browser }) => {
    await expectCases(await login(browser, 'staff1'), G7);
  });

  test('V7 G1 (1–30) · G2 (1–500 ตัวอักษร · ส่วนนำไม่นับ)', async ({ browser }) => {
    const s = await login(browser, 'staff1');
    const ok = 'where is it';

    // ปฏิเสธทั้งชุด · ไม่มีแถวใหม่
    rejected(await submitUi(s, []));                                            // TC-G1-1
    rejected(await submitUi(s, lines('order status', 31)));                     // TC-G1-3
    rejected(await submitUi(s, [ok, 'a'.repeat(501), ok]));                     // TC-G2-2
    rejected(await submitUi(s, [ok, '', ok]));                                  // TC-G2-3
    rejected(await submitUi(s, ['ก'.repeat(501)]));                             // TC-G2-5
    rejected(await submitUi(s, [`[[ORDER:90:120]] ${'a'.repeat(501)}`]));
    expect(await rows(s)).toHaveLength(0);

    // รับ
    let r = await submitUi(s, ['a'.repeat(500)]);                               // TC-G2-1
    expect(r.status, r.error).toBe(201);
    r = await submitUi(s, [`[[ORDER:90:120]] ${'a'.repeat(500)}`]);             // TC-G2-4
    expect(r.status, r.error).toBe(201);
    r = await submitUi(s, ['ก'.repeat(500)]);                                   // TC-G2-5
    expect(r.status, r.error).toBe(201);
    expect(await rows(s)).toHaveLength(3);

    r = await submitUi(s, lines('order status', 30));                           // TC-G1-2
    expect(r.status, r.error).toBe(201);
    const all = await waitFinal(s, 33);
    expect(all).toHaveLength(33);
    const nums = all.map(x => Number(x.item));
    for (let i = 1; i <= 30; i++) expect(nums).toContain(i);
    expect(Math.max(...nums)).toBe(30);
  });

  test('V8 G3 ด่วน ≤ 5 · data-urgent', async ({ browser }) => {
    const s = await login(browser, 'staff1');
    await pause(true);
    for (const n of [4, 5]) {
      const r = await submitUi(s, lines('urgent', n), true);
      expect(r.status, `ด่วน ${n}`).toBe(201);
    }
    let rs = await rows(s);
    expect(rs).toHaveLength(9);
    expect(rs.every(x => x.urgent === 'true')).toBe(true);

    rejected(await submitUi(s, lines('urgent', 6), true));                      // TC-G3-3
    rs = await rows(s);
    expect(rs).toHaveLength(9);
    await pause(false);
  });

  test('V9 G4 ด่วนต่อเนื่องไม่เกิน 4 ขณะมีปกติรอ (หยุด → ส่ง → เปิด)', async ({ browser }) => {
    const s = await login(browser, 'staff1');
    await pause(true);
    expect((await submitUi(s, lines('normal', 10))).status).toBe(201);
    expect((await submitUi(s, lines('urgent a', 5), true)).status).toBe(201);
    expect((await submitUi(s, lines('urgent b', 5), true)).status).toBe(201);
    await pause(false);

    const all = await waitFinal(s, 20);
    const order = all.filter(r => r.seq !== '').sort((a, b) => Number(a.seq) - Number(b.seq));
    expect(order.map(r => Number(r.seq))).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    // ด่วน 4 · ปกติ 1 · ด่วน 4 · ปกติ 1 · ด่วน 2 · ปกติที่เหลือ
    expect(order.map(r => (r.urgent === 'true' ? 'U' : 'N')).join('')).toBe('UUUUNUUUUNUUNNNNNNNN');

    // TC-G4-2: ด่วน 5 อย่างเดียว → ติดกัน
    await reset();
    await pause(true);
    expect((await submitUi(s, lines('urgent', 5), true)).status).toBe(201);
    await pause(false);
    const only = (await waitFinal(s, 5)).sort((a, b) => Number(a.seq) - Number(b.seq));
    expect(only.map(r => r.seq)).toEqual(['1', '2', '3', '4', '5']);
  });

  test('V10 G5 ลองซ้ำ: fail2 → OK (3 ครั้ง) · poison → ERROR (3 ครั้ง)', async ({ browser }) => {
    const s = await login(browser, 'staff1');
    const res = await submitUi(s, ['order fail2 check', 'order poison check', 'where is it']);
    expect(res.status, res.error).toBe(201);
    const by = Object.fromEntries((await waitFinal(s, 3, 60_000)).map(r => [r.item, r]));
    expect(by['1']).toMatchObject({ status: 'OK', attempts: '3' });
    expect(by['2']).toMatchObject({ status: 'ERROR', originalStatus: 'ERROR', attempts: '3' });
    expect(by['3']).toMatchObject({ status: 'OK', attempts: '1' });
  });

  test('V11 G6 ค้าง 200 ปกติรับ · 201 → 429 Retry-After · ด่วนยังรับ', async ({ browser }) => {
    const s = await login(browser, 'staff1');
    await pause(true);
    // 30×6 + 19 = 199 ค้าง
    for (let b = 0; b < 6; b++) expect((await submitApi(s, lines(`order b${b}`, 30))).status, `ชุด ${b}`).toBe(201);
    expect((await submitApi(s, lines('order b6', 19))).status).toBe(201);
    // P + n = 200 → รับ
    expect((await submitApi(s, ['order edge200'])).status).toBe(201);
    expect((await rows(s)).length).toBe(200);

    // P + n = 201 → 429 + Retry-After: 60 + submit-error (ผ่านฟอร์ม) · ไม่บันทึกแถว
    const ui = await submitUi(s, ['order over201']);
    rejected(ui, 429);
    expect(ui.retryAfter).toBe('60');
    expect((await rows(s)).length).toBe(200);

    // TC-G6-5: เกิน 9 → 120 · 17 → 180
    expect(await submitApi(s, lines('order x9', 9))).toMatchObject({ status: 429, retryAfter: '120' });
    expect(await submitApi(s, lines('order x17', 17))).toMatchObject({ status: 429, retryAfter: '180' });
    expect((await rows(s)).length).toBe(200);

    // ชุดด่วนไม่นับ → รับ
    expect((await submitApi(s, ['order urgent'], true)).status).toBe(201);
    expect((await rows(s)).length).toBe(201);
    await pause(false);
  });

  test('V12 G8 เหตุผลแก้ผล ≥ 10 code points · original-status คงเดิม', async ({ browser }) => {
    const staff = await login(browser, 'staff1');
    const text = '[[REFUND:90:120]] refund please'; // ALERT
    expect((await submitUi(staff, [text, text, text, text])).status).toBe(201);
    await waitFinal(staff, 4);

    const rev = await login(browser, 'reviewer1');
    await rev.goto('/results');
    const rowOf = (n: number) => rev.locator(`[data-testid="result-row"][data-item="${n}"]`);
    const tryOverride = async (n: number, status: string, reason: string) => {
      await rowOf(n).getByTestId('override-open').click();
      await rev.getByTestId('override-status').selectOption(status);
      await rev.getByTestId('override-reason').fill(reason);
      await rev.getByTestId('override-submit').click();
    };
    const expectAccepted = async (n: number, status: string) => {
      await expect.poll(async () => { await rev.reload(); return rowOf(n).getAttribute('data-status'); }, { timeout: 20_000 }).toBe(status);
      await expect(rowOf(n)).toHaveAttribute('data-original-status', 'ALERT');
    };

    // 9 code points → ปฏิเสธ (ไทยและละติน) · สถานะไม่เปลี่ยน
    await tryOverride(1, 'OK', 'แก้ผลด่วน'); await expect(rev.getByTestId('override-error')).not.toBeEmpty();
    await rev.reload();
    await tryOverride(1, 'OK', 'abcdefghi'); await expect(rev.getByTestId('override-error')).not.toBeEmpty();
    await rev.reload();
    await expect(rowOf(1)).toHaveAttribute('data-status', 'ALERT');

    // 10 → รับ · 11 → รับ
    await tryOverride(1, 'OK', 'แก้ผลด่วนจ'); await expectAccepted(1, 'OK');
    await tryOverride(2, 'WARN', 'abcdefghij'); await expectAccepted(2, 'WARN');
    await tryOverride(3, 'OK', 'แก้ผลด่วนจร'); await expectAccepted(3, 'OK');
    await tryOverride(4, 'OK', 'abcdefghijk'); await expectAccepted(4, 'OK');

    // ผู้ส่งงานไม่มีปุ่มแก้ผล
    await staff.goto('/results');
    await expect(staff.getByTestId('override-open')).toHaveCount(0);
  });

  test('V13 G9 G10 G11 รายงาน: ok_rate · ธงแดง · NA · CSV', async ({ browser }) => {
    const s1 = await login(browser, 'staff1');
    const s2 = await login(browser, 'staff2');
    const rev = await login(browser, 'reviewer1');

    // U2: OK 6 + WARN 4 (TC-G9-1) · U1: INVALID อย่างเดียว (TC-G9-3)
    expect((await submitUi(s2, [...lines('order status', 6), ...Array(4).fill('[[ORDER:59:120]] where is it')])).status).toBe(201);
    expect((await submitUi(s1, ['help', 'help'])).status).toBe(201);
    await waitFinal(s2, 10);
    await waitFinal(s1, 2);

    const rowOf = (p: Page, unit: string) => p.locator(`[data-testid="report-row"][data-unit="${unit}"]`);
    await rev.goto('/report');
    await expect(rev.getByTestId('report-date')).toBeVisible();
    await expect(rowOf(rev, 'U2')).toHaveAttribute('data-total', '10');
    await expect(rowOf(rev, 'U2')).toHaveAttribute('data-ok-rate', '60.0');
    await expect(rowOf(rev, 'U2')).toHaveAttribute('data-alert', 'none');
    await expect(rowOf(rev, 'U1')).toHaveAttribute('data-ok-rate', 'NA');
    await expect(rowOf(rev, 'U1')).toHaveAttribute('data-alert', 'none');
    await expect(rowOf(rev, 'U1')).toHaveAttribute('data-n-invalid', '2');

    // TC-G9-2: แก้ OK 1 รายการของ U2 เป็น WARN → 50.0 · red
    await rev.goto('/results');
    await rev.locator('[data-testid="result-row"][data-unit="U2"][data-status="OK"]').first().getByTestId('override-open').click();
    await rev.getByTestId('override-status').selectOption('WARN');
    await rev.getByTestId('override-reason').fill('แก้ผลเพื่อทดสอบรายงาน');
    await rev.getByTestId('override-submit').click();
    await expect.poll(async () => { await rev.goto('/report'); return rowOf(rev, 'U2').getAttribute('data-ok-rate'); }, { timeout: 20_000 }).toBe('50.0');
    await expect(rowOf(rev, 'U2')).toHaveAttribute('data-alert', 'red');
    await expect(rowOf(rev, 'U2')).toHaveAttribute('data-n-ok', '5');
    await expect(rowOf(rev, 'U2')).toHaveAttribute('data-n-warn', '5');

    // CSV: หัวตรงสเปก · ตัวเลขตรง report-row
    const [dl] = await Promise.all([rev.waitForEvent('download'), rev.getByTestId('report-export-csv').click()]);
    const csv = fs.readFileSync((await dl.path())!, 'utf8').replace(/^﻿/, '').trim().split(/\r?\n/);
    expect(csv[0]).toBe('date,unit,total,ok,warn,alert,invalid,error,ok_rate');
    const H = csv[0].split(',');
    for (const unit of ['U1', 'U2']) {
      const line = csv.slice(1).map(l => l.split(',')).find(c => c[H.indexOf('unit')] === unit);
      expect(line, `CSV ไม่มีแถว ${unit}`).toBeDefined();
      const r = rowOf(rev, unit);
      const attr = async (k: string) => (await r.getAttribute(k))!;
      expect(line![H.indexOf('total')]).toBe(await attr('data-total'));
      expect(line![H.indexOf('ok')]).toBe(await attr('data-n-ok'));
      expect(line![H.indexOf('warn')]).toBe(await attr('data-n-warn'));
      expect(line![H.indexOf('alert')]).toBe(await attr('data-n-alert'));
      expect(line![H.indexOf('invalid')]).toBe(await attr('data-n-invalid'));
      expect(line![H.indexOf('error')]).toBe(await attr('data-n-error'));
      expect(line![H.indexOf('ok_rate')]).toBe(await attr('data-ok-rate'));
    }
  });

  test('V14 G12 staff2 ไม่เห็น U1 · admin1 ส่ง/แก้ผลไม่ได้ · staff1 เปิด /telemetry ไม่ได้', async ({ browser }) => {
    const s1 = await login(browser, 'staff1');
    const s2 = await login(browser, 'staff2');
    const adm = await login(browser, 'admin1');
    expect((await submitUi(s1, ['where is it'])).status).toBe(201);
    expect((await submitUi(s2, ['where is it'])).status).toBe(201);
    await waitFinal(s1, 1);
    await waitFinal(s2, 1);

    const seen = await rows(s2);
    expect(seen).toHaveLength(1);
    expect(seen.every(r => r.unit === 'U2')).toBe(true);

    const post = await adm.request.post('/api/submit', { data: { lines: ['where is it'], urgent: false } });
    expect(post.status()).toBe(403);
    const ov = await adm.request.post('/api/items/1/override', { data: { status: 'OK', reason: 'ทดสอบสิทธิ์ผู้ดูแล' } });
    expect(ov.status()).toBe(403);

    const resp = await s1.goto('/telemetry');
    const denied = new URL(s1.url()).pathname.startsWith('/login') || resp?.status() === 403;
    expect(denied, `staff1 ต้องเปิด /telemetry ไม่ได้ (url=${s1.url()} status=${resp?.status()})`).toBe(true);

    await adm.goto('/telemetry');
    await expect(adm.getByTestId('telemetry-pending')).toBeVisible();
  });
});

// ───────── V15–V17 ─────────
test.describe('V15–V17', () => {
  test.describe.configure({ mode: 'serial' });

  test('V15 30 × where is it → upstream-row 2 แถว count > 0 · log มี 2 upstream · reply-draft + ttft', async ({ browser }) => {
    await reset();
    const s = await login(browser, 'staff1');
    const res = await submitUi(s, Array(30).fill('where is it'));
    expect(res.status, res.error).toBe(201);
    const t0 = Date.now();
    const done = await waitFinal(s, 30, 60_000);
    expect(Date.now() - t0, 'ชุด 30 ต้องเสร็จภายใน 60 วินาที').toBeLessThan(60_000);
    expect(done.filter(r => r.status === 'ERROR')).toHaveLength(0);

    // TC-SSE-1: หน้ารายละเอียดมี reply-draft และ data-ttft-ms > 0
    const first = s.getByTestId('result-row').first();
    await first.locator('a').first().click();
    await expect(s.getByTestId('reply-draft')).toBeVisible();
    await expect.poll(async () => Number(await s.getByTestId('reply-draft').getAttribute('data-ttft-ms')), { timeout: 15_000 }).toBeGreaterThan(0);

    const adm = await login(browser, 'admin1');
    await adm.goto('/telemetry');
    const ups = adm.getByTestId('upstream-row');
    await expect(ups).toHaveCount(2);
    let total = 0;
    for (let i = 0; i < 2; i++) {
      const c = Number(await ups.nth(i).getAttribute('data-count'));
      expect(c).toBeGreaterThan(0);
      total += c;
    }
    expect(total).toBeGreaterThanOrEqual(30);
    const addrs = await ups.evaluateAll(els => els.map(e => (e as HTMLElement).dataset.upstream));
    expect(new Set(addrs).size).toBe(2);

    if (fs.existsSync(NGINX_LOG)) {
      // log_format hw: $request_id|$msec|$upstream_addr|$upstream_response_time|$request_time|$status|$method|$uri|tag
      const set = new Set(fs.readFileSync(NGINX_LOG, 'utf8').split('\n')
        .map(l => l.split('|')).filter(c => c.length >= 9 && c[7].startsWith('/v1/') && c[5] === '200')
        .map(c => c[2].split(',').pop()!.trim()));
      expect(set.size, `upstream ใน ${NGINX_LOG}`).toBeGreaterThanOrEqual(2);
    } else {
      test.info().annotations.push({ type: 'note', description: `ไม่พบ ${NGINX_LOG} · ข้ามการตรวจ log` });
    }
  });

  test('V16 failover: stop mock-ai-1 → 20 รายการไม่มี ERROR', async ({ browser }) => {
    test.skip(process.env.SKIP_DOCKER === '1', 'SKIP_DOCKER=1');
    test.setTimeout(240_000);
    await reset();
    const compose = (...a: string[]) => execFileSync('docker', ['compose', ...a], { cwd: COMPOSE_DIR, stdio: 'pipe' });
    compose('stop', 'mock-ai-1');
    try {
      await new Promise(r => setTimeout(r, 10_000));
      const s = await login(browser, 'staff1');
      const res = await submitUi(s, Array(20).fill('where is it'));
      expect(res.status, res.error).toBe(201);
      const done = await waitFinal(s, 20, 120_000);
      expect(done.filter(r => r.status === 'ERROR')).toHaveLength(0);
      expect(done.filter(r => r.status === 'OK')).toHaveLength(20);
    } finally {
      compose('start', 'mock-ai-1');
    }
  });

  test('V17 BUG_MODE=1: ตรวจพบกติกาที่ผิด ≥ 3 ข้อ (ต้องตั้ง BUG_BASE_URL)', async ({ browser }) => {
    const bug = process.env.BUG_BASE_URL;
    test.skip(!bug, 'ไม่ตั้ง BUG_BASE_URL (เว็บ instance ที่ BUG_MODE=1)');
    test.setTimeout(300_000);
    const base = bug!;
    await reset(base);
    const s = await login(browser, 'staff1', base);
    const failed: string[] = [];
    const check = async (rule: string, fn: () => Promise<boolean>) => {
      let ok = false; try { ok = await fn(); } catch { ok = false; }
      if (!ok) failed.push(rule);
    };

    // กติกาสถานะ R1–R4 (ส่งชุดเดียว) ตาม TEST-DATA ส่วน 2
    const cases = [...R1, ...R2, ...R3, ...R4];
    await submitUi(s, cases.map(x => x.text));
    const end = Date.now() + 60_000; let rs: Row[] = [];
    while (Date.now() < end) { rs = await rows(s); if (rs.filter(r => FINAL.includes(r.status)).length >= cases.length) break; await s.waitForTimeout(1000); }
    const got = Object.fromEntries(rs.map(r => [r.item, r.status]));
    const ruleOf = (tc: string) => tc.match(/R[1-4]/)?.[0] ?? 'R1';
    for (const rule of ['R1', 'R2', 'R3', 'R4']) {
      await check(rule, async () => cases.every((x, i) => ruleOf(x.tc) !== rule || got[String(i + 1)] === x.status));
    }
    await check('G1', async () => (await submitUi(s, lines('order status', 31))).status === 400);
    await check('G3', async () => (await submitUi(s, lines('urgent', 6), true)).status === 400);
    await check('G4-G6', async () => {
      await pause(true, base);
      try {
        for (let b = 0; b < 6; b++) await submitApi(s, lines(`order b${b}`, 30));
        await submitApi(s, lines('order b6', 19));
        await submitApi(s, ['order edge200']);
        const over = await submitApi(s, ['order over201']);
        return over.status === 429 && over.retryAfter === '60';
      } finally { await pause(false, base); }
    });

    test.info().annotations.push({ type: 'bug-mode-failed-rules', description: failed.join(',') });
    expect(failed.length, `กติกาที่ตรวจพบว่าผิด: ${failed.join(', ')}`).toBeGreaterThanOrEqual(3);
  });
});
