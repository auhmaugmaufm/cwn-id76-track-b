import { randomBytes, scryptSync } from 'node:crypto';
import db, { type Db } from '../lib/db';
export const SEED_USERS = [
 { username: 'staff1', role: 'staff', unit: 'U1' },
 { username: 'staff2', role: 'staff', unit: 'U2' },
 { username: 'reviewer1', role: 'reviewer', unit: null },
 { username: 'admin1', role: 'admin', unit: null },
] as const;
export function hashPassword(password: string): string {
 const salt = randomBytes(16).toString('hex');
 const hash = scryptSync(password, salt, 64).toString('hex');
 return `scrypt$${salt}$${hash}`;
}
export async function seed(target: Db = db): Promise<void> {
 await target.tx(async q => {
  for (const u of SEED_USERS) await q.query('INSERT INTO users(username,password_hash,role,unit) VALUES($1,$2,$3,$4) ON CONFLICT (username) DO UPDATE SET password_hash=excluded.password_hash, role=excluded.role, unit=excluded.unit', [u.username, hashPassword('Hw-test-pass'), u.role, u.unit]);
 });
}
