export type Answer = {
  category: string;
  intent?: string;
  conf_pct: number;
  reply_len: number;
  text_len: number;
};

export type Status = 'INVALID' | 'ALERT' | 'WARN' | 'OK';

const MODE = process.env.BUG_MODE?.trim() === '1' ? 1 : 0;

export const MONEY_ALERT_MIN_CONF = 75 + MODE;
export const OTHER_WARN_MAX_CONF = 60;
export const SHORT_REPLY_MAX_LEN = 20;
export const MIN_TEXT_LEN = 5 - MODE;
export const MAX_ITEMS = 30;
export const MAX_TEXT_LEN = 500;
export const MAX_URGENT_ITEMS = 5;
export const NORMAL_QUEUE_CAP = 200 + MODE; // G6 accept: P + n ≤ cap
export const G6_RETRY_BASE = 200; // G6 Retry-After formula base
export const G8_MIN_REASON_CODE_POINTS = 10;
export const G10_RED_BELOW_TENTHS = 600; // rate < 60.0 → red

export const G1_MAX_ITEMS = MAX_ITEMS;
export const G2_MAX_TEXT_LEN = MAX_TEXT_LEN;
export const G3_MAX_URGENT_ITEMS = MAX_URGENT_ITEMS;

const MONEY_CATEGORIES = new Set(['REFUND', 'PAYMENT', 'CANCEL']);
const CATEGORIES = new Set([
  'ACCOUNT', 'ORDER', 'REFUND', 'CONTACT', 'INVOICE', 'PAYMENT',
  'FEEDBACK', 'DELIVERY', 'SHIPPING', 'SUBSCRIPTION', 'CANCEL',
]);

export function classifyAnswer(answer: Answer): Status {
  const category = answer.category.trim().toUpperCase();
  if (answer.text_len < MIN_TEXT_LEN || !CATEGORIES.has(category)) return 'INVALID';
  if (MONEY_CATEGORIES.has(category) && answer.conf_pct >= MONEY_ALERT_MIN_CONF) return 'ALERT';
  if (MONEY_CATEGORIES.has(category)) return 'WARN';
  if (answer.conf_pct < OTHER_WARN_MAX_CONF || answer.reply_len < SHORT_REPLY_MAX_LEN) return 'WARN';
  return 'OK';
}

export function acceptsItemCount(count: number): boolean {
  return Number.isInteger(count) && count >= 1 && count <= MAX_ITEMS;
}

export function acceptsTextLength(length: number): boolean {
  return Number.isInteger(length) && length >= 1 && length <= MAX_TEXT_LEN;
}

export function acceptsUrgentBatch(size: number): boolean {
  return Number.isInteger(size) && size >= 1 && size <= MAX_URGENT_ITEMS;
}

export function exceedsNormalCapacity(pending: number, incoming: number): boolean {
  return pending + incoming > NORMAL_QUEUE_CAP;
}

export function retryAfterSeconds(pending: number, incoming: number): number {
  return Math.max(60, Math.ceil((pending + incoming - G6_RETRY_BASE) / 8) * 60);
}
