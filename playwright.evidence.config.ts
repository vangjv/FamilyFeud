import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  outputDir: '.artifacts/playwright/evidence',
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  workers: 1,
  reporter: [
    ['list'],
    ['html', { outputFolder: '.artifacts/playwright/evidence-report', open: 'never' }],
  ],
  use: {
    baseURL: 'http://127.0.0.1:4300',
    screenshot: 'on',
    video: 'on',
    trace: 'on',
  },
  projects: [
    {
      name: 'chromium-evidence',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
