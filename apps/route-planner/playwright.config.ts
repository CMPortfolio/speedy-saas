import { defineConfig, devices } from '@playwright/test';

import { tool } from './tool.config';

const port = Number(process.env.PORT ?? tool.devPort);
const baseURL = `http://127.0.0.1:${port}`;

const baseEnv = process.env as Record<string, string>;

/**
 * Every tool's one-moment flow is tested on a phone viewport. `pnpm test:e2e` builds first
 * (turbo: test:e2e depends on build) and starts the production server with the fake route
 * providers, so no test ever calls OpenStreetMap or OSRM. No PostHog key: analytics are no-ops.
 */
export default defineConfig({
  testDir: './tests',
  testMatch: /.*\.spec\.ts/,
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  // Phone viewport and touch in Chromium (the iPhone descriptor would otherwise pick WebKit).
  use: { ...devices['iPhone 13'], browserName: 'chromium', baseURL, trace: 'off' },
  webServer: {
    command: `pnpm exec next start -p ${port}`,
    env: { ...baseEnv, ROUTE_PROVIDERS: 'fake', NEXT_PUBLIC_POSTHOG_KEY: '' },
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
