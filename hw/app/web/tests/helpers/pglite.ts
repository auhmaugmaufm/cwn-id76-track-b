import { PGlite } from '@electric-sql/pglite';
import { schemaSql, type Db, type Queryable } from '../../lib/db';

/** In-process PostgreSQL (PGlite) for unit tests: same SQL dialect, advisory locks and FOR UPDATE SKIP LOCKED as the `db` service. */
export type TestDb = Db & { close(): Promise<void> };
const wrap = (run: (text: string, params?: unknown[]) => Promise<{ rows: unknown[]; affectedRows?: number }>): Queryable => ({
  async query<T>(text: string, params?: unknown[]) {
    const r = await run(text, params);
    return { rows: r.rows as T[], rowCount: r.affectedRows || r.rows.length };
  },
});
export async function pgliteDb(opts: { schema?: boolean } = {}): Promise<TestDb> {
  const pg = new PGlite({ parsers: { 1082: (v: string) => v } });
  if (opts.schema !== false) await pg.exec(schemaSql());
  return {
    ...wrap((text, params) => params?.length ? pg.query(text, params) : pg.exec(text).then(rs => rs[rs.length - 1] ?? { rows: [] })),
    async exec(sql) { await pg.exec(sql); },
    tx: fn => pg.transaction(t => fn(wrap((text, params) => params?.length ? t.query(text, params) : t.exec(text).then(rs => rs[rs.length - 1] ?? { rows: [] })))),
    close: () => pg.close(),
  };
}
