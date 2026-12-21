import { Pool, types } from 'pg';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { randomBytes, scryptSync } from 'node:crypto';

// DESIGN §1–§3: PostgreSQL via DATABASE_URL (compose service `db`).
// count(*)/bigint ids/seq fit in a JS number; DATE stays a 'YYYY-MM-DD' string.
types.setTypeParser(20, value => Number.parseInt(value, 10));
types.setTypeParser(1082, value => value);

export type QueryResult<T> = { rows: T[]; rowCount: number };
export type Queryable = { query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<QueryResult<T>> };
/** Minimal interface shared by the pg Pool adapter (runtime) and the PGlite adapter (unit tests). */
export type Db = Queryable & {
  exec(sql: string): Promise<void>;
  /** BEGIN … COMMIT on one connection; ROLLBACK when `fn` throws. */
  tx<T>(fn: (q: Queryable) => Promise<T>): Promise<T>;
};

export const LOCK_MIGRATE = 41;
export const LOCK_SUBMIT = 42; // DESIGN §6.1 (G6)
export const LOCK_CLAIM = 43; // DESIGN §6.2 (G4)

export function schemaSql(): string {
  return readFileSync(path.join(process.cwd(), 'db', 'schema.sql'), 'utf8');
}
export async function migrate(target: Db = db): Promise<void> {
  await target.tx(async q => {
    await q.query('SELECT pg_advisory_xact_lock($1)', [LOCK_MIGRATE]);
    await q.query(schemaSql());
  });
}

// Simulation accounts are available on first start; never store the supplied password as plaintext.
const seedUsers = [
  ['staff1', 'staff', 'U1'], ['staff2', 'staff', 'U2'],
  ['reviewer1', 'reviewer', null], ['admin1', 'admin', null],
] as const;
async function ensureSeedUsers(target: Db): Promise<void> {
  for (const [username, role, unit] of seedUsers) {
    const salt = randomBytes(16).toString('hex');
    const hash = scryptSync('Hw-test-pass', salt, 64).toString('hex');
    await target.query('INSERT INTO users(username,password_hash,role,unit) VALUES($1,$2,$3,$4) ON CONFLICT (username) DO NOTHING', [username, `scrypt$${salt}$${hash}`, role, unit]);
  }
}

export function fromPool(pool: Pool): Db {
  const wrap = (run: (text: string, params?: unknown[]) => Promise<{ rows: unknown[]; rowCount: number | null }>): Queryable => ({
    async query<T>(text: string, params?: unknown[]) {
      const r = await run(text, params);
      return { rows: r.rows as T[], rowCount: r.rowCount ?? 0 };
    },
  });
  return {
    ...wrap((text, params) => pool.query(text, params as unknown[])),
    async exec(sql) { await pool.query(sql); },
    async tx(fn) {
      const client = await pool.connect();
      let broken: Error | undefined;
      try {
        await client.query('BEGIN');
        const out = await fn(wrap((text, params) => client.query(text, params as unknown[])));
        await client.query('COMMIT');
        return out;
      } catch (error) {
        await client.query('ROLLBACK').catch(e => { broken = e as Error; });
        throw error;
      } finally {
        client.release(broken);
      }
    },
  };
}

const key = Symbol.for('bloodcount.pg');
type State = { pool: Pool; raw: Db; ready?: Promise<void> };
type GlobalDb = typeof globalThis & { [key]?: State };
const g = globalThis as GlobalDb;

function state(): State {
  if (!g[key]) {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgresql://bloodcount:bloodcount@localhost:5432/bloodcount', max: 20 });
    pool.on('error', error => console.error('postgres pool error', error));
    g[key] = { pool, raw: fromPool(pool) };
  }
  return g[key]!;
}
/** Schema + seed accounts once per process (retried on the next call if the DB was not reachable). */
function ready(): Promise<void> {
  const s = state();
  s.ready ??= (async () => { await migrate(s.raw); await ensureSeedUsers(s.raw); })()
    .catch(error => { s.ready = undefined; throw error; });
  return s.ready;
}

/** Lazy: importing this module (e.g. during `next build`) does not connect. */
export const db: Db = {
  async query(text, params) { await ready(); return state().raw.query(text, params); },
  async exec(sql) { await ready(); return state().raw.exec(sql); },
  async tx(fn) { await ready(); return state().raw.tx(fn); },
};
export default db;

/** For CLI scripts: let the process exit. */
export async function closeDb(): Promise<void> {
  const s = g[key];
  g[key] = undefined;
  if (s) await s.pool.end();
}
