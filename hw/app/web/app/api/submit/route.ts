import { NextResponse } from 'next/server';
import db from '@/lib/db';
import { parseSubmitText, validateUrgentCount } from '@/lib/text';
import { insertTextBatch } from '@/lib/submit';
import { readSession } from '@/lib/auth';
import { SESSION_COOKIE } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const token = request.headers.get('cookie')?.split(';').map(v => v.trim()).find(v => v.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1);
  const user = readSession(token ? decodeURIComponent(token) : undefined);
  if (!user || user.role !== 'staff' || !user.unit) return NextResponse.json({ error: 'ไม่มีสิทธิ์ส่งงาน' }, { status: user ? 403 : 401 });

  let body: { lines?: unknown; urgent?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'ข้อมูลส่งงานไม่ถูกต้อง' }, { status: 400 }); }
  if (!Array.isArray(body.lines) || body.lines.some(line => typeof line !== 'string')) return NextResponse.json({ error: 'กรุณาส่ง lines เป็นรายการข้อความ' }, { status: 400 });
  const parsed = parseSubmitText(body.lines.join('\n'));
  if (!parsed.items) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const urgent = body.urgent === true;
  if (!validateUrgentCount(parsed.items.length, urgent)) return NextResponse.json({ error: 'งานด่วนส่งได้ไม่เกิน 5 ข้อความ' }, { status: 400 });

  const result = await insertTextBatch(db, { id: user.id, unit: user.unit }, urgent, parsed.items);
  if ('retry' in result) return NextResponse.json({ error: 'คิวปกติเต็ม กรุณาลองใหม่ภายหลัง' }, { status: 429, headers: { 'Retry-After': String(result.retry) } });
  return NextResponse.json({ batchId: result.id }, { status: 201 });
}
