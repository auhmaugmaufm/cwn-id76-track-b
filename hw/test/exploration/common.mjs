import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const baseURL = process.env.BASE_URL || 'http://127.0.0.1:3430';
const here = path.dirname(fileURLToPath(import.meta.url));
export const fixture = (name) => path.join(here, '..', 'fixtures', 'real', name);
export const emit = (step, input, observed) => console.log(JSON.stringify({ step, input, observed }));
export async function session(username = 'staff1') {
  if (!process.env.WEB_PASSWORD) throw new Error('WEB_PASSWORD environment variable is required');
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.goto(`${baseURL}/login`, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('login-username').fill(username);
  await page.getByTestId('login-password').fill(process.env.WEB_PASSWORD);
  await page.getByTestId('login-submit').click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 15000 });
  return { browser, page };
}
export async function submit(page, lines, urgent = false) {
  await page.goto(`${baseURL}/submit`, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('submit-text').fill(lines.join('\n'));
  if (urgent) await page.getByTestId('submit-urgent').check();
  const responsePromise = page.waitForResponse(r => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/submit').catch(() => null);
  await page.getByTestId('submit-send').click();
  const response = await responsePromise;
  const error = await page.getByTestId('submit-error').innerText().catch(() => '');
  return { httpStatus: response?.status() ?? null, retryAfter: response?.headers()['retry-after'] ?? null, error };
}
export async function rows(page) {
  await page.goto(`${baseURL}/results`, { waitUntil: 'domcontentloaded' });
  return page.getByTestId('result-row').evaluateAll(els => els.map(e => Object.fromEntries(
    ['item','unit','urgent','status','original-status','seq','attempts','upstream','request-id'].map(k => [k, e.getAttribute(`data-${k}`)])
  )));
}
export async function waitFinal(page, timeout = 60000) {
  const end = Date.now() + timeout;
  let values = [];
  while (Date.now() < end) {
    values = await rows(page);
    if (values.length && values.every(r => ['OK','WARN','ALERT','INVALID','ERROR'].includes(r.status))) return values;
    await page.waitForTimeout(250);
  }
  return values;
}
export async function testApi(page, endpoint, body) {
  if (!process.env.TEST_KEY) throw new Error('TEST_KEY environment variable is required for Charter B test API calls');
  const res = await page.request.post(`${baseURL}/api/test/${endpoint}`, { headers: { 'X-Test-Key': process.env.TEST_KEY }, data: body });
  return { status: res.status(), body: await res.text() };
}
export async function fixtureText(name) { return (await readFile(fixture(name), 'utf8')).trimEnd(); }
