import { NextResponse } from 'next/server';
import { authenticate, createSession, SESSION_COOKIE } from '@/lib/auth';
import { getSessionSecret } from '@/lib/session-secret';
export const runtime = 'nodejs';
export async function POST(request: Request) {
  if (!getSessionSecret()) return NextResponse.json({ error: 'ระบบยังไม่ได้ตั้งค่า SESSION_SECRET จึงไม่สามารถเข้าสู่ระบบได้' }, { status: 503 });
  let body: { username?: string; password?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' }, { status: 400 }); }
  const user = await authenticate(body.username || '', body.password || '');
  if (!user) return NextResponse.json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' }, { status: 401 });
  const response = NextResponse.json({ user: { username: user.username, role: user.role, unit: user.unit } });
  response.cookies.set(SESSION_COOKIE, createSession(user), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 8 * 60 * 60 });
  return response;
}
