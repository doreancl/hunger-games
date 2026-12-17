import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;
const baseURL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { outputFolder: 'output/playwright/report', open: 'never' }]],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure'
  },
  projects: [
    {
      name: 'chromium',
      // The suite asserts Spanish copy; Spanish browsers stay on `/` (see middleware.ts).
      use: { ...devices['Desktop Chrome'], locale: 'es-CL' }
    }
  ],
  webServer: {
    command: 'NEXT_PUBLIC_DISABLE_AGENTATION=1 pnpm exec next dev -H 127.0.0.1 -p 3100',
    url: baseURL,
    reuseExistingServer: false,
    stdout: 'ignore',
    stderr: 'pipe'
  }
});
