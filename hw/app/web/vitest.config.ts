import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname) } },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // PGlite (WASM PostgreSQL) takes several seconds to start when many test files run in parallel
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // ค่าทดสอบเท่านั้น (ไม่ใช่ความลับจริง) · เทสกรณีไม่มีค่าอยู่ใน tests/session-secret.test.ts
    env: { SESSION_SECRET: 'vitest-only-session-secret-not-for-production' },
  },
});
