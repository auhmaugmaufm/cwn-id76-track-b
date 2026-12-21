import { NextResponse } from 'next/server';
import db from '@/lib/db';
import { readSession, canAccess, SESSION_COOKIE } from '@/lib/auth';
import { applyOverride } from '@/lib/override';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const raw = (request.headers.get('cookie') || '').split(';').map(v => v.trim()).find(v => v.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1);
  let user = null;
  try { user = readSession(raw ? decodeURIComponent(raw) : undefined); } catch { /* invalid cookie */ }
  if (!user) return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบใหม่' }, { status: 401 });
  if (!canAccess(user, 'override', 'write')) return NextResponse.json({ error: 'ไม่มีสิทธิ์แก้ผล' }, { status: 403 });
  const { id } = await params;
  const itemId = Number(id);
  if (!Number.isSafeInteger(itemId) || itemId < 1) return NextResponse.json({ error: 'ไม่พบรายการ' }, { status: 404 });
  let body: { status?: unknown; reason?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'คำขอไม่ถูกต้อง' }, { status: 400 }); }
  const result = await applyOverride(db, itemId, user.id, body.status, body.reason);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ status: result.newStatus, oldStatus: result.oldStatus });
}
