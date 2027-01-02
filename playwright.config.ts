import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end checks against a running server (dev or `npm run build && npm start`).
 * Uses the Chrome already installed on this machine, so no browser download is needed.
 *   npm run test:e2e   (defaults to http://localhost:4747; set E2E_BASE_URL for another server)
 */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:4747',
    channel: 'chrome',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'phone', use: { ...devices['Pixel 7'], channel: 'chrome' } },
  ],
});
