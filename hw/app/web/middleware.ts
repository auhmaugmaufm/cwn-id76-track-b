import { NextRequest, NextResponse } from 'next/server';
import { getSessionSecret } from './lib/session-secret';
const COOKIE = 'bloodcount_session';
async function valid(value?: string): Promise<{ role: string; unit: string | null } | null> {
  const secret = getSessionSecret();
  if (!value || !secret) return null;
  const [payload, signature, extra] = value.split('.');
  if (!payload || !signature || extra) return null;
  try {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    const decode = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    if (!await crypto.subtle.verify('HMAC', key, decode(signature), new TextEncoder().encode(payload))) return null;
    const data = JSON.parse(new TextDecoder().decode(decode(payload)));
    if (data.exp <= Math.floor(Date.now() / 1000) || !['staff', 'reviewer', 'admin'].includes(data.role)) return null;
    return { role: data.role, unit: data.unit };
  } catch { return null; }
}
export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (path.startsWith('/api/health') || path.startsWith('/api/auth/') || path.startsWith('/api/test/') || path === '/login' || path.startsWith('/_next/') || path === '/favicon.ico') return NextResponse.next();
  const user = await valid(request.cookies.get(COOKIE)?.value);
  const deny = () => path.startsWith('/api/') ? NextResponse.json({ error: 'forbidden' }, { status: user ? 403 : 401 }) : NextResponse.redirect(new URL('/login', request.url));
  if (!user) return deny();
  if (path === '/telemetry' || path.startsWith('/api/telemetry')) return user.role === 'admin' ? NextResponse.next() : deny();
  if (path === '/submit' || path.startsWith('/api/submit')) return user.role === 'staff' ? NextResponse.next() : deny();
  if (path.startsWith('/api/items/') && path.endsWith('/override')) return user.role === 'reviewer' ? NextResponse.next() : deny();
  if (path === '/report' || path.startsWith('/api/report')) return user.role === 'reviewer' ? NextResponse.next() : deny();
  if (path === '/results' || path.startsWith('/items/') || path.startsWith('/api/results') || path.startsWith('/api/items/')) return ['reviewer', 'staff'].includes(user.role) ? NextResponse.next() : deny();
  return NextResponse.next();
}
export const config = { matcher: ['/((?!_next/static|_next/image).*)'] };
