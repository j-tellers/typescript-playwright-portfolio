import { defineConfig } from '@playwright/test';
import { mealieBaseUrl } from './src/config/config';

const apiTests = '**/api/**/*.spec.ts';
const apiSmokeTests = '**/smoke/recipe-api-smoke.spec.ts';
const uiSmokeTests = '**/smoke/administrator-login-smoke.spec.ts';
const uiTests = '**/ui/**/*.spec.ts';
const uiArtifacts = {
  screenshot: 'only-on-failure' as const,
  video: 'retain-on-failure' as const,
};

export default defineConfig({
  testDir: './tests',
  workers: 2,
  fullyParallel: true,
  globalSetup: require.resolve('./global-setup'),
  globalTeardown: require.resolve('./global-teardown'),
  reporter: [['list'], ['html', { outputFolder: 'test-reports', open: process.env.CI ? 'never' : 'always' }]],
  projects: [
    {
      name: 'api',
      testMatch: [apiTests, apiSmokeTests],
      workers: 2,
    },
    {
      name: 'ui-chromium',
      testMatch: [uiTests, uiSmokeTests],
      use: { ...uiArtifacts, browserName: 'chromium' },
      workers: 1,
    },
    {
      name: 'ui-firefox',
      testMatch: [uiTests, uiSmokeTests],
      use: { ...uiArtifacts, browserName: 'firefox' },
      workers: 1,
    },
    {
      name: 'ui-webkit',
      testMatch: [uiTests, uiSmokeTests],
      use: { ...uiArtifacts, browserName: 'webkit' },
      workers: 1,
    },
  ],
  use: {
    baseURL: mealieBaseUrl,
    trace: 'retain-on-failure',
    viewport: { width: 1920, height: 1080 }
  },
});
