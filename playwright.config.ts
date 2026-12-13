import { defineConfig } from '@playwright/test';
import { mealieBaseUrl } from './src/config/config';

const uiTests = '**/ui/**/*.spec.ts';

export default defineConfig({
  testDir: './tests',
  workers: 1,
  fullyParallel: true,
  globalSetup: require.resolve('./global-setup'),
  globalTeardown: require.resolve('./global-teardown'),
  reporter: [['list'], ['html', { outputFolder: 'test-reports', open: 'always' }]],
  projects: [
    { name: 'primary', testIgnore: uiTests },
    { name: 'chromium', testMatch: uiTests, use: { browserName: 'chromium' } },
    { name: 'firefox', testMatch: uiTests, use: { browserName: 'firefox' } },
    { name: 'webkit', testMatch: uiTests, use: { browserName: 'webkit' } },
  ],
  use: {
    baseURL: mealieBaseUrl,
    viewport: { width: 1920, height: 1080 }
  },
});
