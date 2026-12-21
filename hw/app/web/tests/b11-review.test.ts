// B11 code review (track B): regression tests for the fixes in hw/test/CODE-REVIEW-B11.md
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSession, type SessionUser } from '../lib/auth';
import { parseSubmitText, type ParsedText } from '../lib/text';
import { middleware } from '../middleware';
import { pgliteDb } from './helpers/pglite';

const APP = path.resolve(__dirname, '../..');
const users: Record<string, SessionUser> = {
  staff1: { id: 1, username: 'staff1', role: 'staff', unit: 'U1' },
  reviewer1: { id: 3, username: 'reviewer1', role: 'reviewer', unit: null },
  admin1: { id: 4, username: 'admin1', role: 'admin', unit: null },
};
const call = (who: keyof typeof users, url: string) => middleware(new NextRequest(`http://127.0.0.1:3430${url}`, {
  headers: { cookie: `bloodcount_session=${createSession(users[who])}` },
}));
const passed = (r: Response) => r.headers.get('x-middleware-next') === '1';

describe('H1 G6 accept boundary follows BUG_MODE (FR-13) · Retry-After stays based on 200', () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });
  const line = (i: number): ParsedText => ({ text: `n${i} where is it`, textLen: 14 });
  const fill = async (mode: string) => {
    vi.stubEnv('BUG_MODE', mode); vi.resetModules();
    const { insertTextBatch } = await import('../lib/submit');
    const db = await pgliteDb();
    await db.exec("INSERT INTO users(id,username,password_hash,role,unit) VALUES(1,'staff1','x','staff','U1')");
    for (let i = 0; i < 6; i++) await insertTextBatch(db, { id: 1, unit: 'U1' }, false, Array.from({ length: 30 }, (_, j) => line(j)));
    expect(await insertTextBatch(db, { id: 1, unit: 'U1' }, false, Array.from({ length: 20 }, (_, j) => line(j)))).toHaveProperty('id'); // P = 200
    return { db, insert: (n: number) => insertTextBatch(db, { id: 1, unit: 'U1' }, false, Array.from({ length: n }, (_, j) => line(j))) };
  };
  it('BUG_MODE=0: P + n = 201 → 429 Retry-After 60', async () => {
    const { db, insert } = await fill('0');
    expect(await insert(1)).toEqual({ retry: 60 });
    await db.close();
  });
  it('BUG_MODE=1: P + n = 201 accepted, 202 → 429 with Retry-After from base 200', async () => {
    const { db, insert } = await fill('1');
    expect(await insert(1)).toHaveProperty('id');
    expect(await insert(1)).toEqual({ retry: 60 });
    expect(await insert(9)).toEqual({ retry: 120 }); // P + n = 210 → ceil(10/8) × 60
    await db.close();
  });
});

describe('H2 shared/mock_prefix.json is inside the web and mock-ai images', () => {
  const compose = readFileSync(path.join(APP, 'docker-compose.yml'), 'utf8');
  it('compose builds web and both mock-ai replicas from hw/app', () => {
    expect(compose).toMatch(/web:\n(?:.*\n)*?\s+build:\n\s+context: \.\n\s+dockerfile: web\/Dockerfile/);
    expect(compose.match(/context: \.\n\s+dockerfile: mock-ai\/Dockerfile/g)).toHaveLength(2);
  });
  it('both Dockerfiles copy shared/ to /shared, which is where the code resolves it', () => {
    expect(readFileSync(path.join(APP, 'web/Dockerfile'), 'utf8')).toMatch(/^COPY shared \/shared$/m);
    expect(readFileSync(path.join(APP, 'mock-ai/Dockerfile'), 'utf8')).toMatch(/^COPY shared \/shared$/m);
    expect(path.posix.join('/app', '../shared/mock_prefix.json')).toBe('/shared/mock_prefix.json'); // web: WORKDIR /app
    expect(path.posix.dirname(path.posix.dirname('/app/server.py'))).toBe('/'); // mock-ai: parent.parent of /app/server.py
    expect(readFileSync(path.join(APP, '.dockerignore'), 'utf8')).toMatch(/^\.env$/m);
  });
});

describe('H3 G12: admin1 cannot open /items/:id or its SSE stream', () => {
  it('admin1 is redirected from /items/:id and gets 403 from /api/items/:id/stream', async () => {
    const page = await call('admin1', '/items/1');
    expect(page.status).toBe(307);
    expect(new URL(page.headers.get('location')!).pathname).toBe('/login');
    expect((await call('admin1', '/api/items/1/stream')).status).toBe(403);
  });
  it('staff1 and reviewer1 still reach /items/:id; admin1 still reaches /telemetry', async () => {
    expect(passed(await call('staff1', '/items/1'))).toBe(true);
    expect(passed(await call('reviewer1', '/items/1'))).toBe(true);
    expect(passed(await call('admin1', '/telemetry'))).toBe(true);
  });
});

describe('M1 DESIGN §6.1: only the one empty line from the final Enter is dropped', () => {
  it('accepts one trailing newline (LF or CRLF)', () => {
    expect(parseSubmitText('where is it\n').items).toHaveLength(1);
    expect(parseSubmitText('a1 x\r\nb2 y\r\n').items).toHaveLength(2);
  });
  it('rejects two trailing newlines and a trailing whitespace-only line', () => {
    expect(parseSubmitText('where is it\n\n').items).toBeUndefined();
    expect(parseSubmitText('where is it\n   ').items).toBeUndefined();
  });
});
