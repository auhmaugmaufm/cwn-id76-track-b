import db from '@/lib/db';
export const dynamic = 'force-dynamic';
// Ages are computed by PostgreSQL (one clock for writes and reads).
type Stat = { upstream: string; count_ok: number; ok_age_ms: number | null; last_failed: boolean };
const FRESH_MS = 30_000;
export default async function TelemetryPage() {
  const { rows } = await db.query<Stat>('SELECT upstream,count_ok,(EXTRACT(EPOCH FROM now()-last_ok_at)*1000)::float8 AS ok_age_ms,last_failed FROM upstream_stats ORDER BY upstream');
  const pending = (await db.query<{ n: number }>("SELECT count(*)::int AS n FROM items WHERE urgent=false AND status IN ('QUEUED','PROCESSING')")).rows[0].n;
  const fresh = (r: Stat) => r.ok_age_ms !== null && r.ok_age_ms <= FRESH_MS;
  return <main><h1>Telemetry</h1><p>pending normal items: <span data-testid="telemetry-pending">{pending}</span></p>{rows.map(row => {
    const freshOther = rows.some(other => other.upstream !== row.upstream && fresh(other));
    const down = row.last_failed || (freshOther && !fresh(row));
    return <section key={row.upstream} data-testid="upstream-row" data-upstream={row.upstream} data-state={down ? 'down' : 'up'} data-count={row.count_ok}><span>{row.upstream}</span>{' · '}<span>{down ? 'down' : 'up'}</span>{' · count '}<span>{row.count_ok}</span></section>;
  })}</main>;
}
