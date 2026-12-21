import { LOCK_SUBMIT, type Db } from '@/lib/db';
import { exceedsNormalCapacity, retryAfterSeconds } from '@/lib/rules';
import type { ParsedText } from '@/lib/text';

export type SubmitResult = { id: number } | { retry: number };
class CapacityExceeded extends Error { constructor(readonly retry: number) { super('normal queue capacity exceeded'); } }

/** Insert a whole validated batch under the submit advisory lock (DESIGN §6.1). */
export async function insertTextBatch(db: Db, user: { id: number; unit: string }, urgent: boolean, items: ParsedText[]): Promise<SubmitResult> {
  try { return await db.tx(async q => {
    await q.query('SELECT pg_advisory_xact_lock($1)', [LOCK_SUBMIT]);
    if (!urgent) {
      const { rows } = await q.query<{ n: number }>("SELECT count(*)::int AS n FROM items WHERE urgent=false AND status IN ('QUEUED','PROCESSING')");
      const pending = rows[0].n;
      if (exceedsNormalCapacity(pending, items.length)) throw new CapacityExceeded(retryAfterSeconds(pending, items.length));
    }
    const batch = await q.query<{ id: number }>('INSERT INTO batches(user_id,unit,urgent,n_items) VALUES($1,$2,$3,$4) RETURNING id', [user.id, user.unit, urgent, items.length]);
    const batchId = batch.rows[0].id;
    for (const [index, item] of items.entries()) {
      await q.query('INSERT INTO items(batch_id,item_no,unit,urgent,text_raw,text_len) VALUES($1,$2,$3,$4,$5,$6)', [batchId, index + 1, user.unit, urgent, item.text, item.textLen]);
    }
    return { id: batchId };
  }); } catch (error) {
    if (error instanceof CapacityExceeded) return { retry: error.retry };
    throw error;
  }
}
