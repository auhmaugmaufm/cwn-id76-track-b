import { describe, expect, it } from 'vitest';
import { pgliteDb } from './helpers/pglite';
import { alertFor, buildRow, CSV_HEADER, loadReport, okRate, toCsv, todayBangkok, validDate } from '../lib/report';
const c = (ok: number, warn = 0, alert = 0, invalid = 0, error = 0) => ({ ok, warn, alert, invalid, error });

describe('G9 ok_rate', () => {
  it('rounds half up to 1 decimal', () => {
    expect(okRate(c(2, 1))).toBe('66.7');
    expect(okRate(c(1, 7))).toBe('12.5');
    expect(okRate(c(599, 401))).toBe('59.9');
    expect(okRate(c(1, 1999))).toBe('0.1'); // 0.05 → 0.1
    expect(okRate(c(9, 1))).toBe('90.0');
    expect(okRate(c(5))).toBe('100.0');
  });
  it('NA when denominator is 0; INVALID/ERROR not counted', () => {
    expect(okRate(c(0))).toBe('NA');
    expect(okRate(c(0, 0, 0, 3, 2))).toBe('NA');
    expect(okRate(c(1, 0, 0, 5, 5))).toBe('100.0');
  });
});
describe('G10 red alert', () => {
  it('59.9 red, 60.0 and 60.1 none, NA none', () => {
    expect(alertFor(c(599, 401))).toBe('red');
    expect(alertFor(c(600, 400))).toBe('none');
    expect(alertFor(c(601, 399))).toBe('none');
    expect(alertFor(c(0))).toBe('none');
  });
});
describe('G11 csv', () => {
  it('has 9-column header and total = sum of 5 statuses', () => {
    expect(CSV_HEADER).toBe('date,unit,total,ok,warn,alert,invalid,error,ok_rate');
    const csv = toCsv([buildRow('2026-12-21', 'U1', c(2, 1, 0, 1, 1)), buildRow('2026-12-21', 'U2', c(0))]);
    expect(csv.split('\n')).toEqual([CSV_HEADER, '2026-12-21,U1,5,2,1,0,1,1,66.7', '2026-12-21,U2,0,0,0,0,0,0,NA', '']);
  });
});
describe('loadReport', () => {
  it('groups by date/unit using current status and ignores in-flight', async () => {
    const db = await pgliteDb({ schema: false });
    await db.exec(`CREATE TABLE items(unit TEXT, status TEXT, local_date DATE)`);
    const ins = (unit: string, status: string, date: string) => db.query('INSERT INTO items VALUES($1,$2,$3)', [unit, status, date]);
    for (const s of ['OK', 'OK', 'WARN', 'ERROR', 'QUEUED', 'PROCESSING']) await ins('U1', s, '2026-12-21');
    await ins('U1', 'OK', '2026-12-20'); await ins('U2', 'INVALID', '2026-12-21');
    const [u1, u2] = await loadReport(db, '2026-12-21');
    await db.close();
    expect(u1).toMatchObject({ unit: 'U1', total: 4, ok: 2, warn: 1, error: 1, okRate: '66.7', alert_: 'none' });
    expect(u2).toMatchObject({ unit: 'U2', total: 1, invalid: 1, okRate: 'NA', alert_: 'none' });
  });
  it('one row per unit even when empty, red below 60.0, csv matches rows', async () => {
    const db = await pgliteDb({ schema: false });
    await db.exec(`CREATE TABLE items(unit TEXT, status TEXT, local_date DATE)`);
    for (const s of ['OK', 'WARN', 'ALERT', 'INVALID']) await db.query('INSERT INTO items VALUES($1,$2,$3)', ['U2', s, '2026-12-21']);
    const rows = await loadReport(db, '2026-12-21');
    await db.close();
    expect(rows.map(r => r.unit)).toEqual(['U1', 'U2']);
    expect(rows[0]).toMatchObject({ total: 0, okRate: 'NA', alert_: 'none' });
    expect(rows[1]).toMatchObject({ total: 4, okRate: '33.3', alert_: 'red' });
    expect(toCsv(rows).split('\n')[2]).toBe('2026-12-21,U2,4,1,1,1,1,0,33.3');
  });
  it('date helpers use Asia/Bangkok', () => {
    expect(todayBangkok(Date.parse('2026-12-21T17:30:00Z'))).toBe('2026-12-22');
    expect(validDate('2026-02-30')).toBe(false); expect(validDate('2026-12-21')).toBe(true);
  });
});
