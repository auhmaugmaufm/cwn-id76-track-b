import type { Queryable } from '@/lib/db';
import { G10_RED_BELOW_TENTHS } from '@/lib/rules';

export const UNITS = ['U1', 'U2'] as const;
export const CSV_HEADER = 'date,unit,total,ok,warn,alert,invalid,error,ok_rate';

export type Counts = { ok: number; warn: number; alert: number; invalid: number; error: number };
export type ReportRow = Counts & { date: string; unit: string; total: number; okRate: string; alert_: 'red' | 'none' };

/** G9: OK ÷ (OK+WARN+ALERT) × 100, rounded half up to 1 decimal, integer arithmetic only. null = NA. */
export function okRateTenths(c: Counts): number | null {
  const denom = c.ok + c.warn + c.alert;
  if (denom === 0) return null;
  return Math.floor((2000 * c.ok + denom) / (2 * denom));
}
export function formatTenths(t: number | null): string {
  return t === null ? 'NA' : `${Math.floor(t / 10)}.${t % 10}`;
}
export function okRate(c: Counts): string { return formatTenths(okRateTenths(c)); }
/** G10 */
export function alertFor(c: Counts): 'red' | 'none' {
  const t = okRateTenths(c);
  return t !== null && t < G10_RED_BELOW_TENTHS ? 'red' : 'none';
}
export function buildRow(date: string, unit: string, c: Counts): ReportRow {
  return { date, unit, ...c, total: c.ok + c.warn + c.alert + c.invalid + c.error, okRate: okRate(c), alert_: alertFor(c) };
}

export function todayBangkok(now = Date.now()): string {
  return new Date(now + 7 * 3600_000).toISOString().slice(0, 10);
}
export function validDate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Status after override, by submission date (Asia/Bangkok); QUEUED/PROCESSING not counted. */
export async function loadReport(db: Queryable, date: string, units: readonly string[] = UNITS): Promise<ReportRow[]> {
  const { rows } = await db.query<{ unit: string; status: string; n: number }>('SELECT unit, status, count(*)::int AS n FROM items WHERE local_date = $1::date GROUP BY unit, status', [date]);
  return units.map(unit => {
    const c: Counts = { ok: 0, warn: 0, alert: 0, invalid: 0, error: 0 };
    for (const r of rows) if (r.unit === unit) {
      const k = r.status.toLowerCase() as keyof Counts;
      if (k in c) c[k] = r.n;
    }
    return buildRow(date, unit, c);
  });
}

export function toCsv(rows: ReportRow[]): string {
  const lines = rows.map(r => [r.date, r.unit, r.total, r.ok, r.warn, r.alert, r.invalid, r.error, r.okRate].join(','));
  return [CSV_HEADER, ...lines].join('\n') + '\n';
}
