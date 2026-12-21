import { describe, expect, it } from 'vitest';
import { acceptsItemCount, acceptsTextLength, acceptsUrgentBatch, exceedsNormalCapacity, retryAfterSeconds } from '../lib/rules';
import { parseSubmitText, validateUrgentCount } from '../lib/text';

describe('G1, G2, G3 text batch edges from TEST-DATA.md', () => {
  it('G1 accepts 1 and 30 lines; rejects 0 and 31 atomically', () => {
    expect(acceptsItemCount(1)).toBe(true); expect(acceptsItemCount(30)).toBe(true);
    expect(acceptsItemCount(0)).toBe(false); expect(acceptsItemCount(31)).toBe(false);
    expect(parseSubmitText('')).toMatchObject({ error: expect.any(String) });
    expect(parseSubmitText(Array.from({ length: 30 }, (_, i) => `order status ${i}`).join('\n')).items).toHaveLength(30);
    expect(parseSubmitText(Array.from({ length: 31 }, () => 'order').join('\n')).items).toBeUndefined();
  });
  it('G2 trims lines, rejects interior blanks, and excludes mock prefix from code point length', () => {
    expect(acceptsTextLength(1)).toBe(true); expect(acceptsTextLength(500)).toBe(true); expect(acceptsTextLength(501)).toBe(false);
    expect(parseSubmitText(`${'a'.repeat(500)}\nvalid\n${'b'.repeat(501)}`).items).toBeUndefined();
    expect(parseSubmitText(`[[ORDER:90:120]] ${'a'.repeat(500)}`).items?.[0]).toMatchObject({ textLen: 500 });
    expect(parseSubmitText(`${'ก'.repeat(500)}`).items?.[0].textLen).toBe(500);
    expect(parseSubmitText(`${'ก'.repeat(501)}`).items).toBeUndefined();
    expect(parseSubmitText('first\n\nsecond').items).toBeUndefined();
    expect(parseSubmitText('   helps   ').items?.[0].textLen).toBe(5);
    expect(parseSubmitText('first\n').items).toHaveLength(1);
  });
  it('G3 accepts urgent 4 and 5, rejects 6; normal batches bypass urgent limit', () => {
    expect(acceptsUrgentBatch(4)).toBe(true); expect(acceptsUrgentBatch(5)).toBe(true); expect(acceptsUrgentBatch(6)).toBe(false);
    expect(validateUrgentCount(5, true)).toBe(true); expect(validateUrgentCount(6, true)).toBe(false);
    expect(validateUrgentCount(30, false)).toBe(true);
  });
});

describe('G6 atomic capacity and Retry-After', () => {
  it('allows P+n=200 and rejects 201', () => {
    expect(exceedsNormalCapacity(199, 1)).toBe(false); expect(exceedsNormalCapacity(200, 1)).toBe(true);
    expect(retryAfterSeconds(200, 1)).toBe(60);
  });
  it('follows max(60, ceil((P+n-200)/8)*60)', () => {
    expect(retryAfterSeconds(200, 9)).toBe(120); expect(retryAfterSeconds(200, 17)).toBe(180);
    expect(retryAfterSeconds(150, 1)).toBe(60);
  });
});
