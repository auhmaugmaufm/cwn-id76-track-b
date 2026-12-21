import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import db from '@/lib/db';
import { readSession, canAccess, visibleUnit, SESSION_COOKIE } from '@/lib/auth';
import OverrideButton from './override-dialog';

export const dynamic = 'force-dynamic';
type Row = { id: number; item_no: number; unit: string; urgent: boolean; status: string; original_status: string | null; seq: number | null; attempts: number; upstream: string | null; request_id: string | null; category: string | null; conf_pct: number | null };

export default async function ResultsPage() {
  const user = readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) redirect('/login');
  const unit = visibleUnit(user);
  const { rows } = await db.query<Row>(`SELECT id,item_no,unit,urgent,status,original_status,seq,attempts,upstream,request_id,category,conf_pct FROM items ${unit ? 'WHERE unit = $1' : ''} ORDER BY id DESC`, unit ? [unit] : []);
  const canOverride = canAccess(user, 'override', 'write');
  const th = ['รายการ', 'หน่วย', 'ประเภท', 'สถานะ', 'สถานะเดิม', 'ลำดับ', 'ครั้ง', 'upstream', 'request id', 'หมวด/conf', ''];
  return <main><h1>ผลการตรวจ</h1><table><thead><tr>{th.map((h, i) => <th key={i}>{h}</th>)}</tr></thead><tbody>{rows.map(r => (
    <tr key={r.id} data-testid="result-row" data-item={r.item_no} data-unit={r.unit} data-urgent={r.urgent ? 'true' : 'false'}
      data-status={r.status} data-original-status={r.original_status ?? ''} data-seq={r.seq ?? ''} data-attempts={r.attempts}
      data-upstream={r.upstream ?? ''} data-request-id={r.request_id ?? ''}>
      <td><Link href={`/items/${r.id}`}>#{r.item_no}</Link></td><td>{r.unit}</td><td>{r.urgent ? 'ด่วน' : 'ปกติ'}</td><td>{r.status}</td>
      <td>{r.original_status ?? '–'}</td><td>{r.seq ?? '–'}</td><td>{r.attempts}</td><td>{r.upstream ?? '–'}</td><td>{r.request_id ?? '–'}</td>
      <td>{r.category ?? '–'} · {r.conf_pct ?? '–'}</td>
      <td>{canOverride && ['OK', 'WARN', 'ALERT', 'INVALID'].includes(r.status) ? <OverrideButton itemId={r.id} current={r.status} /> : null}</td>
    </tr>))}</tbody></table></main>;
}
