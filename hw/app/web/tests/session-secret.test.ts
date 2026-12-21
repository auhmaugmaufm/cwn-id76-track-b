// H7 (B11): ไม่มี SESSION_SECRET fallback ในโค้ด · auth และ middleware ใช้แหล่งเดียว (lib/session-secret.ts)
import { createHmac } from 'node:crypto';
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSession, readSession, SessionSecretMissingError, type SessionUser } from '../lib/auth';
import { getSessionSecret } from '../lib/session-secret';
import { middleware } from '../middleware';

const reviewer: SessionUser = { id: 3, username: 'reviewer1', role: 'reviewer', unit: null };
const OLD_FALLBACK = 'bloodcount-local-development-session-secret';
function forge(secret: string, user: SessionUser = reviewer): string {
  const payload = Buffer.from(JSON.stringify({ ...user, exp: Math.floor(Date.now() / 1000) + 3600, nonce: 'x' })).toString('base64url');
  return `${payload}.${createHmac('sha256', secret).update(payload).digest('base64url')}`;
}
const request = (path: string, token?: string) => new NextRequest(`http://127.0.0.1:3430${path}`, { headers: token ? { cookie: `bloodcount_session=${token}` } : {} });

afterEach(() => { vi.unstubAllEnvs(); });

describe('H7 session secret', () => {
  it('treats unset/blank SESSION_SECRET as missing', () => {
    vi.stubEnv('SESSION_SECRET', '');
    expect(getSessionSecret()).toBeNull();
    vi.stubEnv('SESSION_SECRET', '   ');
    expect(getSessionSecret()).toBeNull();
    vi.stubEnv('SESSION_SECRET', 'abc');
    expect(getSessionSecret()).toBe('abc');
  });
  it('refuses to issue or accept sessions without SESSION_SECRET', async () => {
    const token = createSession(reviewer);
    vi.stubEnv('SESSION_SECRET', '');
    expect(() => createSession(reviewer)).toThrow(SessionSecretMissingError);
    expect(readSession(token)).toBeNull();
    expect(readSession(forge(OLD_FALLBACK))).toBeNull();
    expect((await middleware(request('/api/report/csv', forge(OLD_FALLBACK)))).status).toBe(401);
  });
  it('rejects cookies signed with the old hard-coded fallback', async () => {
    expect(readSession(forge(OLD_FALLBACK))).toBeNull();
    expect((await middleware(request('/api/report/csv', forge(OLD_FALLBACK)))).status).toBe(401);
  });
  it('auth and middleware verify with the same secret', async () => {
    const token = createSession(reviewer);
    expect(readSession(token)).toMatchObject({ role: 'reviewer' });
    expect((await middleware(request('/api/report/csv', token))).status).toBe(200);
    vi.stubEnv('SESSION_SECRET', 'rotated-secret');
    expect(readSession(token)).toBeNull();
    expect((await middleware(request('/api/report/csv', token))).status).toBe(401);
  });
});
