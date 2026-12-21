// Outbox on PostgreSQL (DESIGN §6.1–6.3). PGlite runs everywhere; the concurrency block needs a real server:
//   TEST_DATABASE_URL=postgresql://… npx vitest run tests/postgres.test.ts   (the tables in that database are emptied)
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { fromPool, migrate, type Db } from '../lib/db';
import { claimOne, completeItem, failItem } from '../lib/dispatcher';
import { insertTextBatch as insertBatch } from '../lib/submit';
import type { ParsedText } from '../lib/text';
import { pgliteDb, type TestDb } from './helpers/pglite';

const line = (text: string): ParsedText => ({ text, textLen: Array.from(text).length });
const lines = (n: number, prefix = 'n') => Array.from({ length: n }, (_, i) => line(`${prefix}${i + 1} where is it`));
const staff = { id: 1, unit: 'U1' };
async function clean(db: Db) {
  await db.exec("DELETE FROM overrides; DELETE FROM items; DELETE FROM batches; DELETE FROM upstream_stats; UPDATE dispatcher_state SET paused=false,urgent_streak=0,next_seq=1;");
  await db.exec("INSERT INTO users(id,username,password_hash,role,unit) VALUES(1,'staff1','x','staff','U1') ON CONFLICT (id) DO NOTHING");
}
async function drain(db: Db) {
  const order: string[] = [];
  for (let item = await claimOne(db); item; item = await claimOne(db)) {
    order.push(item.textRaw.split(' ')[0]);
    await db.query("UPDATE items SET status='OK' WHERE id=$1", [item.id]);
  }
  return order;
}

describe('PostgreSQL Outbox (PGlite)', () => {
  let db: TestDb;
  beforeAll(async () => { db = await pgliteDb(); });
  afterAll(() => db.close());
  beforeEach(() => clean(db));

  it('G6: P counted inside the locked transaction · 200 accepted, 201 → Retry-After 60 · urgent not counted · nothing written on reject', async () => {
    expect(await insertBatch(db, staff, false, lines(30))).toHaveProperty('id');
    for (let i = 0; i < 5; i++) await insertBatch(db, staff, false, lines(30));
    expect(await insertBatch(db, staff, false, lines(19))).toHaveProperty('id'); // P = 199
    expect(await insertBatch(db, staff, false, lines(1))).toHaveProperty('id'); // P + n = 200
    expect(await insertBatch(db, staff, false, lines(1))).toEqual({ retry: 60 });
    expect(await insertBatch(db, staff, false, lines(9))).toEqual({ retry: 120 });
    expect(await insertBatch(db, staff, true, lines(5, 'u'))).toHaveProperty('id');
    const counts = (await db.query<{ urgent: boolean; n: number }>('SELECT urgent, count(*)::int AS n FROM items GROUP BY urgent ORDER BY urgent')).rows;
    expect(counts).toEqual([{ urgent: false, n: 200 }, { urgent: true, n: 5 }]);
    expect((await db.query<{ n: number }>('SELECT count(*)::int AS n FROM batches')).rows[0].n).toBe(9);
  });

  it('G4 through the DB: urgent ×4, normal, urgent… · seq 1.. in claim order · paused claims nothing', async () => {
    await insertBatch(db, staff, false, lines(2));
    await insertBatch(db, staff, true, lines(5, 'u'));
    await db.query('UPDATE dispatcher_state SET paused=true WHERE id=1');
    expect(await claimOne(db)).toBeNull();
    await db.query('UPDATE dispatcher_state SET paused=false WHERE id=1');
    expect(await drain(db)).toEqual(['u1', 'u2', 'u3', 'u4', 'n1', 'u5', 'n2']);
    const seqs = (await db.query<{ text_raw: string; seq: number }>('SELECT text_raw, seq FROM items ORDER BY seq')).rows.map(r => `${r.seq}:${r.text_raw.split(' ')[0]}`);
    expect(seqs).toEqual(['1:u1', '2:u2', '3:u3', '4:u4', '5:n1', '6:u5', '7:n2']);
  });

  it('G5: retry keeps seq, waits next_try_at, ERROR after attempt 3 with original_status ERROR; success stores answer and headers', async () => {
    await insertBatch(db, staff, false, [line('order poison check'), line('where is it')]);
    const first = (await claimOne(db))!;
    expect(first).toMatchObject({ textRaw: 'order poison check', seq: 1, attempts: 1 });
    await failItem(db, first.id, 'http_500', '10.0.0.1:9000', 'a'.repeat(32));
    const second = (await claimOne(db))!; // poison waits 1 s → the next ready item is taken
    expect(second).toMatchObject({ textRaw: 'where is it', seq: 2, attempts: 1 });
    await completeItem(db, second.id, { category: 'ORDER', intent: 'cancel_order', conf_pct: 90, reply_len: 120, text_len: 11 }, { text: '{}', logprobs: [], completion_tokens: 3 }, '10.0.0.2:9000', 'b'.repeat(32), 12);
    for (const attempt of [2, 3]) {
      await db.query("UPDATE items SET next_try_at=now() - interval '1 second' WHERE id=$1", [first.id]);
      const again = (await claimOne(db))!;
      expect(again).toMatchObject({ id: first.id, seq: 1, attempts: attempt });
      await failItem(db, again.id, 'http_500', null, null);
    }
    const rows = (await db.query('SELECT text_raw,status,original_status,attempts,seq,upstream,request_id,category,conf_pct,ttft_ms FROM items ORDER BY id')).rows;
    expect(rows).toEqual([
      { text_raw: 'order poison check', status: 'ERROR', original_status: 'ERROR', attempts: 3, seq: 1, upstream: '10.0.0.1:9000', request_id: 'a'.repeat(32), category: null, conf_pct: null, ttft_ms: null },
      { text_raw: 'where is it', status: 'OK', original_status: 'OK', attempts: 1, seq: 2, upstream: '10.0.0.2:9000', request_id: 'b'.repeat(32), category: 'ORDER', conf_pct: 90, ttft_ms: 12 },
    ]);
    expect(await claimOne(db)).toBeNull();
  });
});

const url = process.env.TEST_DATABASE_URL;
describe.skipIf(!url)('PostgreSQL Outbox under concurrency (real server · TEST_DATABASE_URL)', () => {
  let pool: Pool;
  let db: Db;
  beforeAll(async () => { pool = new Pool({ connectionString: url, max: 20 }); db = fromPool(pool); await migrate(db); });
  afterAll(() => pool.end());
  beforeEach(() => clean(db));

  it('8 workers claim 40 items: each exactly once, seq 1..40 without gaps or duplicates', async () => {
    await insertBatch(db, staff, false, lines(30));
    await insertBatch(db, staff, true, lines(5, 'u'));
    await insertBatch(db, staff, false, lines(5, 'm'));
    const claimed: number[] = [];
    await Promise.all(Array.from({ length: 8 }, async () => {
      for (let item = await claimOne(db); item; item = await claimOne(db)) claimed.push(item.id);
    }));
    expect(claimed).toHaveLength(40);
    expect(new Set(claimed).size).toBe(40);
    const seqs = (await db.query<{ seq: number }>("SELECT seq FROM items WHERE status='PROCESSING' AND attempts=1 ORDER BY seq")).rows.map((r: { seq: number }) => r.seq);
    expect(seqs).toEqual(Array.from({ length: 40 }, (_, i) => i + 1));
  });

  it('G6 race: P = 190 and ten batches of 8 at the same time → exactly one 201, the others Retry-After 60', async () => {
    for (let i = 0; i < 6; i++) await insertBatch(db, staff, false, lines(30));
    await insertBatch(db, staff, false, lines(10)); // P = 190
    const results = await Promise.all(Array.from({ length: 10 }, () => insertBatch(db, staff, false, lines(8))));
    expect(results.filter(r => 'id' in r)).toHaveLength(1);
    expect(results.filter(r => 'retry' in r)).toEqual(Array(9).fill({ retry: 60 }));
    expect((await db.query<{ n: number }>("SELECT count(*)::int AS n FROM items WHERE urgent=false AND status IN ('QUEUED','PROCESSING')")).rows[0].n).toBe(198);
  });
});
