import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { applyOverride, reasonLength } from '../lib/override';
import { pgliteDb, type TestDb } from './helpers/pglite';

let db: TestDb;
let id: number;
beforeAll(async () => {
  db = await pgliteDb();
  await db.exec("INSERT INTO users(id,username,password_hash,role,unit) VALUES(1,'staff1','x','staff','U1'),(2,'reviewer1','x','reviewer',NULL)");
  await db.exec("INSERT INTO batches(id,user_id,unit,urgent,n_items) VALUES(1,1,'U1',false,1)");
});
afterAll(() => db.close());
beforeEach(async () => {
  await db.exec('DELETE FROM overrides; DELETE FROM items;');
  id = (await db.query<{ id: number }>("INSERT INTO items(batch_id,item_no,unit,urgent,text_raw,text_len,status,original_status) VALUES(1,1,'U1',false,'hello world',11,'ALERT','ALERT') RETURNING id")).rows[0].id;
});
const count = async () => (await db.query<{ n: number }>('SELECT count(*)::int n FROM overrides')).rows[0].n;
const statusOf = async (columns = 'status') => (await db.query(`SELECT ${columns} FROM items WHERE id=$1`, [id])).rows[0];
const setStatus = (status: string) => db.query('UPDATE items SET status=$1 WHERE id=$2', [status, id]);

describe('G8 override reason boundary (Thai code points)', () => {
  it.each([['แก้ผลด่วน', 9], ['abcdefghi', 9], ['แก้ผลด่วนจ', 10], ['abcdefghij', 10], ['แก้ผลด่วนจร', 11], ['abcdefghijk', 11]])('%s has %i code points', (r, n) => expect(reasonLength(r)).toBe(n));
  it('rejects 9 and writes nothing', async () => {
    for (const r of ['แก้ผลด่วน', 'abcdefghi']) expect(await applyOverride(db, id, 2, 'OK', r)).toMatchObject({ ok: false, status: 400 });
    expect(await count()).toBe(0);
    expect(await statusOf()).toEqual({ status: 'ALERT' });
  });
  it('accepts 10 and 11, keeps original_status, records history', async () => {
    expect(await applyOverride(db, id, 2, 'OK', 'แก้ผลด่วนจ')).toMatchObject({ ok: true, oldStatus: 'ALERT', newStatus: 'OK' });
    expect(await applyOverride(db, id, 2, 'INVALID', 'แก้ผลด่วนจร')).toMatchObject({ ok: true, oldStatus: 'OK', newStatus: 'INVALID' });
    expect(await statusOf('status,original_status')).toEqual({ status: 'INVALID', original_status: 'ALERT' });
    expect(await count()).toBe(2);
  });
});

describe('state diagram: any final OK/WARN/ALERT/INVALID -> any of the four', () => {
  const S = ['OK', 'WARN', 'ALERT', 'INVALID'];
  for (const from of S) for (const to of S) it(`${from} -> ${to}`, async () => {
    await setStatus(from);
    expect(await applyOverride(db, id, 2, to, 'abcdefghij')).toMatchObject({ ok: true });
    expect(await statusOf()).toEqual({ status: to });
  });
  for (const from of ['ERROR', 'QUEUED', 'PROCESSING']) it(`${from} cannot be overridden`, async () => {
    await setStatus(from);
    expect(await applyOverride(db, id, 2, 'OK', 'abcdefghij')).toMatchObject({ ok: false, status: 400 });
    expect(await count()).toBe(0);
  });
  it('rejects invalid target and missing item', async () => {
    expect(await applyOverride(db, id, 2, 'ERROR', 'abcdefghij')).toMatchObject({ ok: false });
    expect(await applyOverride(db, 999, 2, 'OK', 'abcdefghij')).toMatchObject({ ok: false, status: 404 });
  });
});
