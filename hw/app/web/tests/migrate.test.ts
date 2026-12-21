import { describe, expect, it } from 'vitest';
import { migrate } from '../lib/db';
import { pgliteDb } from './helpers/pglite';
describe('migrate', () => {
 it('creates the ER tables and is safe to run repeatedly', async () => {
  const db = await pgliteDb({ schema: false });
  await migrate(db); await migrate(db); await migrate(db);
  const tables = (await db.query<{ name: string }>("SELECT table_name AS name FROM information_schema.tables WHERE table_schema='public'")).rows.map(x => x.name);
  expect(tables).toEqual(expect.arrayContaining(['users','batches','items','overrides','dispatcher_state','upstream_stats']));
  const columns = (await db.query<{ table_name: string; column_name: string }>("SELECT table_name, column_name FROM information_schema.columns WHERE table_schema='public'")).rows;
  for (const column of ['text_raw','text_len','item_no','category','intent','conf_pct','reply_len','reply_partial','ttft_ms','status','urgent','seq']) {
   expect(columns).toContainEqual({ table_name: 'items', column_name: column });
  }
  expect(columns.some(c => c.table_name === 'items' && ['filename','image','rbc','wbc','plt'].includes(c.column_name))).toBe(false);
  expect((await db.query('SELECT id FROM dispatcher_state')).rows).toEqual([{id:1}]);
  await db.close();
 });
});
