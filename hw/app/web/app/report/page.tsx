import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import db from '@/lib/db';
import { readSession, canAccess, visibleUnit, SESSION_COOKIE } from '@/lib/auth';
import { loadReport, todayBangkok, validDate, UNITS } from '@/lib/report';
import DatePicker from './date-picker';

export const dynamic = 'force-dynamic';

export default async function ReportPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const user = readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) redirect('/login');
  if (!canAccess(user, 'report')) redirect('/login');
  const { date: q } = await searchParams;
  const date = validDate(q) ? q : todayBangkok();
  const unit = visibleUnit(user);
  const rows = await loadReport(db, date, unit ? [unit] : UNITS);
  return <main><h1>รายงานรายวัน</h1>
    <label>วันที่ <DatePicker value={date} /></label>{' '}
    <a data-testid="report-export-csv" href={`/api/report/csv?date=${date}`} download={`report-${date}.csv`}>ดาวน์โหลด CSV</a>
    <table><thead><tr><th>หน่วยงาน</th><th>รวม</th><th>OK</th><th>WARN</th><th>ALERT</th><th>INVALID</th><th>ERROR</th><th>อัตราปกติ (%)</th></tr></thead>
    <tbody>{rows.map(r => (
      <tr key={r.unit} data-testid="report-row" data-unit={r.unit} data-ok-rate={r.okRate} data-alert={r.alert_} data-total={r.total}
        data-n-ok={r.ok} data-n-warn={r.warn} data-n-alert={r.alert} data-n-invalid={r.invalid} data-n-error={r.error}
        style={r.alert_ === 'red' ? { color: '#b91c1c', fontWeight: 700 } : undefined}>
        <td>{r.unit}</td><td>{r.total}</td><td>{r.ok}</td><td>{r.warn}</td><td>{r.alert}</td><td>{r.invalid}</td><td>{r.error}</td><td>{r.okRate}</td>
      </tr>))}</tbody></table></main>;
}
