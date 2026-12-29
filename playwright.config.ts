import { defineConfig, devices } from '@playwright/test';

const built = process.env.TRAINING_REFERENCE_BUILT === '1';
const baseURL = built ? 'https://127.0.0.1:4204' : 'http://127.0.0.1:4204';

export default defineConfig({
  testDir: './tests/e2e',
  use: { baseURL, ignoreHTTPSErrors: built, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: built
      ? 'wrangler dev --local --config dist/training_demo/wrangler.json --local-protocol https --ip 127.0.0.1 --port 4204 --persist-to .wrangler/state'
      : 'npm run dev',
    url: baseURL,
    ignoreHTTPSErrors: built,
    reuseExistingServer: false,
  },
});
