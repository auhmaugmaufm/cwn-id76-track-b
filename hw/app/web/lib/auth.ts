import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import db from './db';
import { getSessionSecret } from './session-secret';

export type Role = 'staff' | 'reviewer' | 'admin';
export type SessionUser = { id: number; username: string; role: Role; unit: 'U1' | 'U2' | null };
export const SESSION_COOKIE = 'bloodcount_session';
const SESSION_SECONDS = 60 * 60 * 8;
export class SessionSecretMissingError extends Error {
  constructor() { super('SESSION_SECRET is not set; refusing to issue sessions'); this.name = 'SessionSecretMissingError'; }
}

function signature(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('base64url');
}
export function createSession(user: SessionUser, now = Date.now()): string {
  const secret = getSessionSecret();
  if (!secret) throw new SessionSecretMissingError();
  const payload = Buffer.from(JSON.stringify({ ...user, exp: Math.floor(now / 1000) + SESSION_SECONDS, nonce: randomBytes(12).toString('base64url') })).toString('base64url');
  return `${payload}.${signature(payload, secret)}`;
}
export function readSession(value: string | undefined, now = Date.now()): SessionUser | null {
  const secret = getSessionSecret();
  if (!value || !secret) return null;
  const [payload, supplied, extra] = value.split('.');
  if (!payload || !supplied || extra) return null;
  const expected = Buffer.from(signature(payload, secret));
  const actual = Buffer.from(supplied);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (!Number.isInteger(data.id) || !['staff', 'reviewer', 'admin'].includes(data.role) || data.exp <= Math.floor(now / 1000)) return null;
    if (data.role === 'staff' && !['U1', 'U2'].includes(data.unit)) return null;
    return { id: data.id, username: data.username, role: data.role, unit: data.unit };
  } catch { return null; }
}
export async function authenticate(username: string, password: string): Promise<SessionUser | null> {
  const row = (await db.query<SessionUser & { password_hash: string }>('SELECT id, username, password_hash, role, unit FROM users WHERE username = $1', [username])).rows[0];
  if (!row) return null;
  const [algorithm, salt, digest] = row.password_hash.split('$');
  if (algorithm !== 'scrypt' || !salt || !digest) return null;
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(digest, 'hex');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  return { id: row.id, username: row.username, role: row.role, unit: row.unit };
}
export function canAccess(user: SessionUser | null, resource: string, action = 'read'): boolean {
  if (!user) return false;
  if (resource === 'telemetry') return user.role === 'admin';
  if (resource === 'submit') return user.role === 'staff' && action === 'write';
  if (resource === 'override') return user.role === 'reviewer' && action === 'write';
  if (resource === 'report') return user.role === 'reviewer';
  if (resource === 'results') return user.role === 'reviewer' || user.role === 'staff';
  return false;
}
export function visibleUnit(user: SessionUser): string | null {
  return user.role === 'staff' ? user.unit : null;
}
