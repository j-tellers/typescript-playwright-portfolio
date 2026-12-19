import { request, type APIRequestContext, type Page } from '@playwright/test';
import { MealieHttpClient } from '../api/clients/mealie-api-client';
import { HttpError } from '../api/clients/http-client';
import { mealieBaseUrl } from '../config/config';
import { test as baseTest, expect } from './environment.fixture';
import { TrackedMealieHttpClient } from './tracked-mealie-api-client';

// Mealie v3.31.0's publicly documented first-run defaults, for local testing only.
const defaultCredentials = {
  username: 'admin',
  password: 'MyPassword',
};
const defaultEmail = 'changeme@example.com';
const testEmail = 'portfolio-admin@example.com';

async function authenticate(context: APIRequestContext, baseUrl: string): Promise<string> {
  const loginClient = new MealieHttpClient(context, baseUrl);
  try {
    return await loginClient.login(defaultCredentials);
  } catch (error) {
    if (error instanceof HttpError && error.status === 401) {
      throw new Error('Mealie rejected the default administrator login (HTTP 401). Check the test account credentials.');
    }
    throw error;
  }
}

export async function initializeMealieAdmin(): Promise<void> {
  const context = await request.newContext();
  try {
    const token = await authenticate(context, mealieBaseUrl);
    const client = new MealieHttpClient(context, mealieBaseUrl, undefined, {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    });
    const currentUser = (await client.getCurrentUser()).body;
    if (
      typeof currentUser !== 'object' || currentUser === null ||
      currentUser.admin !== true || currentUser.username !== defaultCredentials.username ||
      typeof currentUser.id !== 'string' || !currentUser.id ||
      typeof currentUser.group !== 'string' || !currentUser.group ||
      typeof currentUser.household !== 'string' || !currentUser.household ||
      (currentUser.email !== defaultEmail && currentUser.email !== testEmail)
    ) {
      throw new Error('The Mealie account does not match the expected local test administrator; no account changes were made.');
    }
    if (currentUser.email === defaultEmail) {
      await client.updateUser({ ...currentUser, email: testEmail });
      const updatedUser = (await client.getCurrentUser()).body;
      if (
        typeof updatedUser !== 'object' || updatedUser === null ||
        updatedUser.id !== currentUser.id || updatedUser.username !== defaultCredentials.username ||
        updatedUser.admin !== true || updatedUser.email !== testEmail
      ) {
        throw new Error('The Mealie administrator email update could not be verified.');
      }
    }
  } finally {
    await context.dispose();
  }
}

type AuthFixtures = {
  authenticatedPage: Page;
  mealieApi: TrackedMealieHttpClient;
  sessionApi: MealieHttpClient;
};

type AuthWorkerFixtures = {
  mealieAuth: { context: APIRequestContext; token: string; credentials: typeof defaultCredentials };
  mealieCredentials: typeof defaultCredentials;
};

export const test = baseTest.extend<AuthFixtures, AuthWorkerFixtures>({
  authenticatedPage: async ({ page, mealieBaseUrl, mealieCredentials }, use) => {
    const client = new MealieHttpClient(page.request, mealieBaseUrl);
    await client.login(mealieCredentials);
    await use(page);
  },
  sessionApi: async ({ request, mealieBaseUrl }, use) => {
    await use(new MealieHttpClient(request, mealieBaseUrl));
  },
  mealieAuth: [async ({ mealieBaseUrl }, use) => {
    const context = await request.newContext();
    try {
      const token = await authenticate(context, mealieBaseUrl);
      await use({ context, token, credentials: defaultCredentials });
    } finally {
      await context.dispose();
    }
  }, { scope: 'worker' }],
  mealieApi: [async ({ mealieAuth, mealieBaseUrl }, use) => {
    const client = new TrackedMealieHttpClient(mealieAuth.context, mealieBaseUrl, undefined, {
      Accept: 'application/json',
      Authorization: `Bearer ${mealieAuth.token}`,
    });
    try {
      await use(client);
    } finally {
      const failures: unknown[] = [];
      for (const cleanup of [
        () => client.cleanupShoppingLists(),
        () => client.cleanupRecipes(),
        () => client.cleanupFoods(),
        () => client.cleanupUnits(),
        () => client.cleanupUsers(),
      ]) {
        try {
          await cleanup();
        } catch (error) {
          failures.push(error);
        }
      }
      if (failures.length === 1) {
        throw failures[0];
      }
      if (failures.length > 1) {
        throw new AggregateError(failures, 'Failed to clean up test-owned resources.');
      }
    }
  }, { auto: true }],
  mealieCredentials: [async ({ mealieAuth }, use) => {
    await use(mealieAuth.credentials);
  }, { scope: 'worker' }],
});

export { baseTest as unauthenticatedTest, expect };
