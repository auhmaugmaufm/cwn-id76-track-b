import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/tc.spec.ts',
  timeout: 180_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['json', { outputFile: 'test-results/tc-results.json' }], ['list']],
  outputDir: 'test-results/tc',
  use: { baseURL: process.env.BASE_URL || 'http://127.0.0.1:3430', viewport: { width: 960, height: 720 }, video: 'on', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 960, height: 720 } } }],
});
