import { NextResponse } from 'next/server';
import db, { LOCK_CLAIM, LOCK_SUBMIT } from '@/lib/db';
export const runtime = 'nodejs';
function allowed(request: Request) { return process.env.ENABLE_TEST_API === '1' && request.headers.get('X-Test-Key') === (process.env.TEST_KEY || 'hw-test-key'); }
export async function POST(request: Request) {
  if (!allowed(request)) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  // Hold the submit (G6) and claim (G4) locks so reset never interleaves with a batch insert or a claim.
  await db.tx(async q => {
    await q.query('SELECT pg_advisory_xact_lock($1)', [LOCK_SUBMIT]);
    await q.query('SELECT pg_advisory_xact_lock($1)', [LOCK_CLAIM]);
    await q.query('DELETE FROM overrides'); await q.query('DELETE FROM items'); await q.query('DELETE FROM batches'); await q.query('DELETE FROM upstream_stats');
    await q.query('UPDATE dispatcher_state SET paused=false,urgent_streak=0,next_seq=1 WHERE id=1');
  });
  return NextResponse.json({ status: 'ok' });
}
