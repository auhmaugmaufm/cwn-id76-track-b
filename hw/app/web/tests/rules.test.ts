import { afterEach, describe, expect, it, vi } from 'vitest';

type Row = [string, string, number, number, number, string];
const rows: Row[] = [
  ['TC-R1-1', 'REFUND', 74, 120, 13, 'WARN'],
  ['TC-R1-2', 'REFUND', 75, 120, 13, 'ALERT'],
  ['TC-R1-3', 'REFUND', 76, 120, 13, 'ALERT'],
  ['TC-R1-4', 'CANCEL', 75, 120, 17, 'ALERT'],
  ['TC-R1-5', 'PAYMENT', 75, 120, 14, 'ALERT'],
  ['TC-R2-1', 'ORDER', 59, 120, 11, 'WARN'],
  ['TC-R2-2', 'ORDER', 60, 120, 11, 'OK'],
  ['TC-R2-3', 'ORDER', 61, 120, 11, 'OK'],
  ['TC-R3-1', 'ORDER', 90, 19, 11, 'WARN'],
  ['TC-R3-2', 'ORDER', 90, 20, 11, 'OK'],
  ['TC-R3-3', 'ORDER', 90, 21, 11, 'OK'],
  ['TC-R4-1', 'ORDER', 90, 120, 4, 'INVALID'],
  ['TC-R4-2', 'ORDER', 90, 120, 5, 'OK'],
  ['TC-R4-3', 'ORDER', 90, 120, 6, 'OK'],
  ['TC-R4-4', 'BILLING', 90, 120, 13, 'INVALID'],
  ['TC-PRI-1', 'PAYMENT', 90, 10, 13, 'ALERT'],
  ['TC-PRI-2', 'REFUND', 90, 120, 2, 'INVALID'],
  ['TC-SSE-1', 'ORDER', 90, 120, 11, 'OK'],
  ['เพิ่ม-เงิน', 'REFUND', 60, 120, 13, 'WARN'],
  ['เพิ่ม-trim', 'ORDER', 90, 120, 5, 'OK'],
];

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe.each([0, 1])('rules with BUG_MODE=%i', (mode) => {
  it('evaluates every row in TEST-DATA.md section 2', async () => {
    vi.stubEnv('BUG_MODE', String(mode));
    vi.resetModules();
    const { classifyAnswer } = await import('../lib/rules');
    for (const [name, category, conf_pct, reply_len, text_len, expected] of rows) {
      const result = mode === 1 && ['TC-R1-2', 'TC-R1-4', 'TC-R1-5'].includes(name) ? 'WARN'
        : mode === 1 && name === 'TC-R4-1' ? 'OK'
        : expected;
      expect(classifyAnswer({ category, conf_pct, reply_len, text_len }), name).toBe(result);
    }
  });

  it('exports the G1–G3 boundaries', async () => {
    vi.stubEnv('BUG_MODE', String(mode));
    vi.resetModules();
    const rules = await import('../lib/rules');
    expect(rules.G1_MAX_ITEMS).toBe(30);
    expect(rules.acceptsItemCount(1)).toBe(true);
    expect(rules.acceptsItemCount(30)).toBe(true);
    expect(rules.acceptsItemCount(31)).toBe(false);
    expect(rules.G2_MAX_TEXT_LEN).toBe(500);
    expect(rules.acceptsTextLength(1)).toBe(true);
    expect(rules.acceptsTextLength(500)).toBe(true);
    expect(rules.acceptsTextLength(501)).toBe(false);
    expect(rules.G3_MAX_URGENT_ITEMS).toBe(5);
    expect(rules.acceptsUrgentBatch(5)).toBe(true);
    expect(rules.acceptsUrgentBatch(6)).toBe(false);
  });

  it('uses the queue boundary and keeps retry timing anchored to 200', async () => {
    vi.stubEnv('BUG_MODE', String(mode));
    vi.resetModules();
    const rules = await import('../lib/rules');
    expect(rules.exceedsNormalCapacity(199, 1)).toBe(false);
    expect(rules.exceedsNormalCapacity(200, 1)).toBe(mode === 0);
    expect(rules.exceedsNormalCapacity(201, 1)).toBe(true);
    expect(rules.retryAfterSeconds(200, 1)).toBe(60);
  });
});
