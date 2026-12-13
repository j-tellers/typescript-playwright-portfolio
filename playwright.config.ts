import { defineConfig } from '@playwright/test';
import { mealieBaseUrl } from './src/config/config';

const uiTests = '**/ui/**/*.spec.ts';
const uiSmokeTest = '**/smoke/administrator-login-smoke.spec.ts';
const uiScreenshots = { screenshot: 'only-on-failure' as const };

export default defineConfig({
  testDir: './tests',
  workers: 1,
  fullyParallel: true,
  globalSetup: require.resolve('./global-setup'),
  globalTeardown: require.resolve('./global-teardown'),
  reporter: [['list'], ['html', { outputFolder: 'test-reports', open: process.env.CI ? 'never' : 'always' }]],
  projects: [
    { name: 'primary', testIgnore: [uiTests, uiSmokeTest] },
    { name: 'ui-smoke', testMatch: uiSmokeTest, use: { ...uiScreenshots, browserName: 'chromium' } },
    { name: 'ui-chromium', testMatch: uiTests, use: { ...uiScreenshots, browserName: 'chromium' } },
    { name: 'ui-firefox', testMatch: uiTests, use: { ...uiScreenshots, browserName: 'firefox' } },
    { name: 'ui-webkit', testMatch: uiTests, use: { ...uiScreenshots, browserName: 'webkit' } },
  ],
  use: {
    baseURL: mealieBaseUrl,
    viewport: { width: 1920, height: 1080 }
  },
});
