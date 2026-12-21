import { defineConfig, devices } from '@playwright/test';

// BASE_URL: เว็บที่รันจริง (docker compose up) · ใช้ 127.0.0.1 (cookie Secure ใช้ได้บน Chromium)
const baseURL = process.env.BASE_URL || 'http://127.0.0.1:3430';

export default defineConfig({
  testDir: './e2e',
  testMatch: /.*\.spec\.ts/,
  timeout: 180_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1, // ทุกเทสใช้ฐานข้อมูลร่วมกัน (reset ก่อนแต่ละเทส) จึงรันทีละเทส
  retries: 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  outputDir: 'test-results',
  use: { baseURL, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
