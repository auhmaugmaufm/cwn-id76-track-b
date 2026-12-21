import type { Db } from '@/lib/db';

export const OVERRIDE_STATUSES = ['OK', 'WARN', 'ALERT', 'INVALID'] as const;
import { G8_MIN_REASON_CODE_POINTS } from '@/lib/rules';
export const REASON_MIN_CODE_POINTS = G8_MIN_REASON_CODE_POINTS;

export type OverrideResult =
  | { ok: true; oldStatus: string; newStatus: string }
  | { ok: false; status: number; error: string };

export function reasonLength(reason: string): number {
  return Array.from(reason.trim()).length; // REQUIREMENTS: code points after trimming leading/trailing whitespace
}

export function validateOverride(currentStatus: string, newStatus: unknown, reason: unknown): string | null {
  if (!(OVERRIDE_STATUSES as readonly string[]).includes(currentStatus)) return 'รายการนี้ยังไม่มีผลสุดท้ายหรือเป็น ERROR จึงแก้ผลไม่ได้';
  if (typeof newStatus !== 'string' || !(OVERRIDE_STATUSES as readonly string[]).includes(newStatus)) return 'สถานะใหม่ต้องเป็น OK WARN ALERT หรือ INVALID';
  if (typeof reason !== 'string' || reasonLength(reason) < REASON_MIN_CODE_POINTS) return `เหตุผลต้องมีอย่างน้อย ${REASON_MIN_CODE_POINTS} ตัวอักษร`;
  return null;
}

/** G8: reviewer-only (checked by caller); append to overrides, change items.status only; original_status untouched. */
export async function applyOverride(db: Db, itemId: number, userId: number, newStatus: unknown, reason: unknown): Promise<OverrideResult> {
  return db.tx(async (q): Promise<OverrideResult> => {
    const item = (await q.query<{ status: string }>('SELECT status FROM items WHERE id = $1 FOR UPDATE', [itemId])).rows[0];
    if (!item) return { ok: false, status: 404, error: 'ไม่พบรายการ' };
    const error = validateOverride(item.status, newStatus, reason);
    if (error) return { ok: false, status: 400, error };
    await q.query('INSERT INTO overrides(item_id,user_id,old_status,new_status,reason) VALUES($1,$2,$3,$4,$5)', [itemId, userId, item.status, newStatus, (reason as string).trim()]);
    await q.query('UPDATE items SET status = $2 WHERE id = $1', [itemId, newStatus]);
    return { ok: true, oldStatus: item.status, newStatus: newStatus as string };
  });
}
