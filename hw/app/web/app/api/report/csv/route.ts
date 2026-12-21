import { cookies } from 'next/headers';
import db from '@/lib/db';
import { readSession, canAccess, visibleUnit, SESSION_COOKIE } from '@/lib/auth';
import { loadReport, toCsv, todayBangkok, validDate, UNITS } from '@/lib/report';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const user = readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) return Response.json({ error: 'unauthorized' }, { status: 401 });
  if (!canAccess(user, 'report')) return Response.json({ error: 'forbidden' }, { status: 403 });
  const q = new URL(request.url).searchParams.get('date');
  const date = validDate(q) ? q : todayBangkok();
  const unit = visibleUnit(user);
  const body = toCsv(await loadReport(db, date, unit ? [unit] : UNITS));
  return new Response(body, { headers: {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="report-${date}.csv"`,
  } });
}
