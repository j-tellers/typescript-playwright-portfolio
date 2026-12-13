import { defineConfig } from '@playwright/test';
import { mealieBaseUrl } from './src/config/config';

const apiTests = '**/api/**/*.spec.ts';
const smokeTests = '**/smoke/**/*.spec.ts';
const uiTests = '**/ui/**/*.spec.ts';
const uiScreenshots = { screenshot: 'only-on-failure' as const };

export default defineConfig({
  testDir: './tests',
  workers: 2,
  fullyParallel: true,
  globalSetup: require.resolve('./global-setup'),
  globalTeardown: require.resolve('./global-teardown'),
  reporter: [['list'], ['html', { outputFolder: 'test-reports', open: process.env.CI ? 'never' : 'always' }]],
  projects: [
    {
      name: 'smoke',
      testMatch: smokeTests,
      use: uiScreenshots,
      workers: 1,
    },
    {
      name: 'api',
      testMatch: apiTests,
      workers: 2,
      dependencies: ['smoke'],
    },
    {
      name: 'ui-chromium',
      testMatch: uiTests,
      use: { ...uiScreenshots, browserName: 'chromium' },
      workers: 1,
      dependencies: ['api'],
    },
    {
      name: 'ui-firefox',
      testMatch: uiTests,
      use: { ...uiScreenshots, browserName: 'firefox' },
      workers: 1,
      dependencies: ['ui-chromium'],
    },
    {
      name: 'ui-webkit',
      testMatch: uiTests,
      use: { ...uiScreenshots, browserName: 'webkit' },
      workers: 1,
      dependencies: ['ui-firefox'],
    },
  ],
  use: {
    baseURL: mealieBaseUrl,
    viewport: { width: 1920, height: 1080 }
  },
});
