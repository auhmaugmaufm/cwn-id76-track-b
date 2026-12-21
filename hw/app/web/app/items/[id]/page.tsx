import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import db from '@/lib/db';
import { readSession, canAccess, visibleUnit, SESSION_COOKIE } from '@/lib/auth';
import ReplyDraft from './reply-draft';

export const dynamic = 'force-dynamic';
type Item = { id: number; item_no: number; unit: string; urgent: boolean; status: string; text_raw: string; reply_partial: string; ttft_ms: number | null; category: string | null; intent: string | null; conf_pct: number | null };

export default async function ItemPage({ params }: { params: Promise<{ id: string }> }) {
  const user = readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!user || !canAccess(user, 'results')) redirect('/login'); // G12: admin sees /telemetry only
  const { id } = await params;
  if (!/^\d{1,15}$/.test(id)) notFound();
  const item = (await db.query<Item>('SELECT id,item_no,unit,urgent,status,text_raw,reply_partial,ttft_ms,category,intent,conf_pct FROM items WHERE id=$1', [Number(id)])).rows[0];
  const unit = visibleUnit(user);
  if (!item || (unit && item.unit !== unit)) notFound();
  return <main><h1>รายการ #{item.item_no}</h1>
    <p>หน่วย {item.unit} · {item.urgent ? 'ด่วน' : 'ปกติ'}</p>
    <p>ข้อความ: {item.text_raw}</p>
    <ReplyDraft itemId={item.id} initialDraft={item.reply_partial} initialTtft={item.ttft_ms} initialStatus={item.status} category={item.category} intent={item.intent} confPct={item.conf_pct} />
    <p><a href="/results">กลับไปผลการตรวจ</a></p></main>;
}
