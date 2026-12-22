import { randomUUID } from 'node:crypto';
import { request as apiRequest } from '@playwright/test';
import { expect, test } from '../../src/fixtures/auth.fixture';
import { mealieBaseUrl } from '../../src/config/config';
import { MealieHttpClient } from '../../src/api/clients/mealie-api-client';
import {
  deleteTokenResponseSchema,
  longLivedTokenResponseSchema,
  sessionTokenResponseSchema,
  userResponseSchema,
  type UserCreateRequest,
  type UserOutInput,
} from '../../src/api/schemas/authentication';
import {
  objectDetailErrorSchema,
  stringDetailErrorSchema,
} from '../../src/api/schemas/errors';
import {
  foodPaginationResponseSchema,
  foodResponseSchema,
  type FoodCreateRequest,
  type FoodListParams,
} from '../../src/api/schemas/foods';
import { createRecipes } from '../../src/test-support/recipe-helpers';
import { createRegisteredUser } from '../../src/test-support/user-helpers';

// Registers a test user, then demonstrates how Mealie's session cookie and
// bearer token authenticate that same user across login, refresh, and logout.
test('refreshes a session and keeps its bearer valid after logout', async ({ mealieApi, sessionApi, mealieBaseUrl }) => {
  const userCredentials: UserCreateRequest = {
    email: `user-${randomUUID()}@example.com`,
    username: `user-${randomUUID()}`,
    password: 'Password123!',
    fullName: 'Test User',
    passwordConfirm: 'Password123!',
  };

  const user = await createRegisteredUser(mealieApi, userCredentials);

  // POST /api/auth/token: Sign in the new user and establish the session cookie.
  const postAuthTokenResponse = await sessionApi.postAuthToken({
    username: userCredentials.username,
    password: userCredentials.password,
  });
  expect(postAuthTokenResponse.status).toBe(200);

  const parsedAuthTokenResponse = sessionTokenResponseSchema.parse(postAuthTokenResponse.body);
  expect(parsedAuthTokenResponse.access_token.length).toBeGreaterThan(0);
  expect(parsedAuthTokenResponse.token_type).toBe('bearer');

  // GET /api/users/self: Confirm the session cookie authenticates the created user.
  const getCurrentUserResponse = await sessionApi.getCurrentUser();
  expect(getCurrentUserResponse.status).toBe(200);

  const parsedCurrentUserResponse = userResponseSchema.parse(getCurrentUserResponse.body);
  expect(parsedCurrentUserResponse.id).toBe(user.id);

  // POST /api/auth/refresh: Exchange the authenticated session for a refreshed bearer.
  const refreshTokenResponse = await sessionApi.refreshSession();
  expect(refreshTokenResponse.status).toBe(200);

  const refreshedSession = sessionTokenResponseSchema.parse(refreshTokenResponse.body);
  expect(refreshedSession.access_token.length).toBeGreaterThan(0);
  expect(refreshedSession.token_type).toBe('bearer');

  // GET /api/users/self: Use a cookie-free context to prove the refreshed bearer works alone.
  const bearerContext = await apiRequest.newContext();
  try {
    const bearerApi = new MealieHttpClient(bearerContext, mealieBaseUrl);
    const refreshedUserResponse = await bearerApi.getCurrentUser({
      headers: { Authorization: `Bearer ${refreshedSession.access_token}` },
    });
    expect(refreshedUserResponse.status).toBe(200);

    const refreshedUser = userResponseSchema.parse(refreshedUserResponse.body);
    expect(refreshedUser.id).toBe(user.id);
  } finally {
    await bearerContext.dispose();
  }

  // POST /api/auth/logout: Clear the session cookie without revoking the issued bearer.
  const logoutResponse = await sessionApi.logout();
  expect(logoutResponse.status).toBe(200);

  // GET /api/users/self: Confirm the logged-out session cookie no longer authenticates.
  const clearedCookieResponse = await sessionApi.getCurrentUser({ throwOnError: false });
  expect(clearedCookieResponse.status).toBe(401);
  const clearedCookieError = stringDetailErrorSchema.parse(clearedCookieResponse.body);
  expect(clearedCookieError.detail).toBe('Could not validate credentials');

  // GET /api/users/self: Confirm logout did not revoke the bearer, using another clean context.
  const bearerContext2 = await apiRequest.newContext();
  try {
    const bearerApi2 = new MealieHttpClient(bearerContext2, mealieBaseUrl);
    const refreshedUserResponse2 = await bearerApi2.getCurrentUser({
      headers: { Authorization: `Bearer ${refreshedSession.access_token}` },
    });
    expect(refreshedUserResponse2.status).toBe(200);

    const refreshedUser2 = userResponseSchema.parse(refreshedUserResponse2.body);
    expect(refreshedUser2.id).toBe(user.id);
  } finally {
    await bearerContext2.dispose();
  }
});

// Uses a real recipe so the 401 proves authentication is required for an
// existing protected resource, rather than indicating that the recipe is missing.
test('rejects a request without credentials', async ({ mealieApi, sessionApi }) => {
  const [{ id: recipeId }] = await createRecipes(mealieApi, {
    name: 'TC_recipe_missing_credential',
    data: {},
  });

  // GET /api/recipes/{recipeId}: Request an existing recipe through a context with no credentials.
  const missingCredentialResponse = await sessionApi.getRecipe(recipeId, { throwOnError: false });
  expect(missingCredentialResponse.status).toBe(401);
  const missingCredentialError = stringDetailErrorSchema.parse(missingCredentialResponse.body);
  expect(missingCredentialError.detail).toBe('Could not validate credentials');
});

// Verifies an owned API token can authenticate a protected read, cannot be refreshed,
// and becomes invalid after the owner revokes it.
test('authenticates, rejects refresh, and revokes a long-lived API token', async ({ mealieApi, mealieBaseUrl }) => {
  // GET /api/users/self: Record the authenticated owner's ID for the bearer identity check.
  const ownerResponse = await mealieApi.getCurrentUser();
  expect(ownerResponse.status).toBe(200);
  const owner = userResponseSchema.parse(ownerResponse.body);

  // POST /api/users/api-tokens: Create an owned token and retain its ID for revocation.
  const tokenName = `test-token-${randomUUID()}`;

  const createTokenResponse = await mealieApi.createApiToken({ name: tokenName });
  const tokenId = longLivedTokenResponseSchema.pick({ id: true }).parse(createTokenResponse.body).id;
  let tokenRevoked = false;

  // Attempt cleanup if an assertion fails before normal revocation completes.
  try {
    expect(createTokenResponse.status).toBe(201);
    const createdToken = longLivedTokenResponseSchema.parse(createTokenResponse.body);

    // GET /api/users/self: Send only the long-lived bearer from a fresh context
    // and verify that it authenticates as the token owner.
    const bearerContext = await apiRequest.newContext();
    try {
      const bearerApi = new MealieHttpClient(bearerContext, mealieBaseUrl);
      const response = await bearerApi.getCurrentUser({
        headers: { Authorization: `Bearer ${createdToken.token}` },
      });

      expect(response.status).toBe(200);
      const user = userResponseSchema.parse(response.body);
      expect(user.id).toBe(owner.id);
    } finally {
      await bearerContext.dispose();
    }

    // POST /api/auth/refresh: Confirm an API token cannot be exchanged for a session token.
    const refreshContext = await apiRequest.newContext();
    try {
      const refreshApi = new MealieHttpClient(refreshContext, mealieBaseUrl);
      const refreshResponse = await refreshApi.refreshSession({
        headers: { Authorization: `Bearer ${createdToken.token}` },
        throwOnError: false,
      });
      expect(refreshResponse.status).toBe(400);

      const refreshError = stringDetailErrorSchema.parse(refreshResponse.body);
      expect(refreshError.detail).toBe('API tokens cannot be exchanged for a session token');
    } finally {
      await refreshContext.dispose();
    }

    // DELETE /api/users/api-tokens/{token_id}: Revoke this token with the authenticated owner client.
    const deleteTokenResponse = await mealieApi.deleteApiToken(tokenId);
    expect(deleteTokenResponse.status).toBe(200);
    const parsedDeleteTokenResponse = deleteTokenResponseSchema.parse(deleteTokenResponse.body);
    expect(parsedDeleteTokenResponse.tokenDelete).toBe(tokenName);
    tokenRevoked = true;

    // GET /api/users/self: Confirm the same bearer now fails in a context
    // without cookies that could mask revocation.
    const verifyContext = await apiRequest.newContext();
    try {
      const verifyApi = new MealieHttpClient(verifyContext, mealieBaseUrl);
      const verifyResponse = await verifyApi.getCurrentUser({
        headers: { Authorization: `Bearer ${createdToken.token}` },
        throwOnError: false,
      });
      expect(verifyResponse.status).toBe(401);
      const verifyError = stringDetailErrorSchema.parse(verifyResponse.body);
      expect(verifyError.detail).toBe('Unauthorized');
    } finally {
      await verifyContext.dispose();
    }
  } finally {
    if (!tokenRevoked) {
      // DELETE /api/users/api-tokens/{token_id}: Retry revocation if the normal delete did not complete.
      const teardownResponse = await mealieApi.deleteApiToken(tokenId, { throwOnError: false });
      if (teardownResponse.status === 200) {
        const parsedTeardownResponse = deleteTokenResponseSchema.parse(teardownResponse.body);
        expect(parsedTeardownResponse.tokenDelete).toBe(tokenName);
      } else if (teardownResponse.status !== 404) {
        throw new Error(`Unexpected status during teardown: ${teardownResponse.status}`);
      }
    }
  }
});

// Distinguishes an invalid bearer from a missing credential by sending a
// synthetic token in a context with no cookies or default authorization.
test('rejects a request with an invalid bearer token', async () => {
  const invalidToken = 'invalid-token';
  const invalidBearerContext = await apiRequest.newContext();
  try {
    const invalidBearerApi = new MealieHttpClient(invalidBearerContext, mealieBaseUrl);
    // GET /api/users/self: Reject the synthetic bearer instead of accepting any inherited credentials.
    const response = await invalidBearerApi.getCurrentUser({
      headers: { Authorization: `Bearer ${invalidToken}` },
      throwOnError: false,
    });
    expect(response.status).toBe(401);

    const error = stringDetailErrorSchema.parse(response.body);
    expect(error.detail).toBe('Could not validate credentials');
  } finally {
    await invalidBearerContext.dispose();
  }
});

// Verifies a registered non-admin cannot create food, confirms it is not persisted,
// and leaves the admin fixture responsible for cleaning up test-owned resources.
test('denies food creation by a non-admin user without persisting it', async ({ mealieApi, sessionApi }) => {
  const userCredentials: UserCreateRequest = {
    email: `user-${randomUUID()}@example.com`,
    username: `user-${randomUUID()}`,
    password: 'Password123!',
    fullName: 'Test User',
    passwordConfirm: 'Password123!',
  };

  const user = await createRegisteredUser(mealieApi, userCredentials);

  // GET /api/admin/users/{item_id}: Retrieve the new user's full admin record before changing permissions.
  const userRecordResponse = await mealieApi.getUser(user.id);
  expect(userRecordResponse.status).toBe(200);
  const parsedUserRecord = userResponseSchema.parse(userRecordResponse.body);
  expect(parsedUserRecord.id).toBe(user.id);

  const userUpdateInfo: UserOutInput = {
    ...parsedUserRecord,
    admin: false,
    canOrganize: false,
  };

  // PUT /api/admin/users/{item_id}: Set the account to non-admin and disable food organization.
  const userUpdateResponse = await mealieApi.updateAdminUser(user.id, userUpdateInfo, {
    throwOnError: false,
  });
  expect(userUpdateResponse.status).toBe(200);
  const parsedUpdatedUserRecord = userResponseSchema.parse(userUpdateResponse.body);
  expect(parsedUpdatedUserRecord.admin).toBe(false);
  expect(parsedUpdatedUserRecord.canOrganize).toBe(false);

  // POST /api/auth/token: Sign in through a separate session client, leaving the admin client available.
  const postAuthTokenResponse = await sessionApi.postAuthToken({
    username: userCredentials.username,
    password: userCredentials.password,
  });
  expect(postAuthTokenResponse.status).toBe(200);
  const parsedAuthTokenResponse = sessionTokenResponseSchema.parse(postAuthTokenResponse.body);
  expect(parsedAuthTokenResponse.access_token.length).toBeGreaterThan(0);
  expect(parsedAuthTokenResponse.token_type).toBe('bearer');

  const newFoodRequest: FoodCreateRequest = {
    name: `Test Food - ${randomUUID()}`,
  };
  // POST /api/foods: Attempt creation as the restricted user and track any unexpected success for cleanup.
  const postFoodResponse = await sessionApi.createFood(newFoodRequest, {
    throwOnError: false,
    headers: { 'Accept-Language': 'en-US' },
  });
  mealieApi.trackCreatedFood(postFoodResponse);
  expect(postFoodResponse.status).toBe(403);
  const permissionError = objectDetailErrorSchema.safeParse(postFoodResponse.body);
  if (!permissionError.success) {
    throw new Error('Expected a food permission error response');
  }
  expect(permissionError.data.detail.error).toBe(true);
  expect(
    permissionError.data.detail.message === 'You do not have permission to perform this action',
    'Expected the food permission error message',
  ).toBe(true);

  const newFoodSearchRequest: FoodListParams = { search: newFoodRequest.name, page: 1 };

  // GET /api/foods?search=...: Use the admin client to confirm the denied food was not persisted.
  const foodSearchResponse = await mealieApi.getFoods(newFoodSearchRequest);
  expect(foodSearchResponse.status).toBe(200);
  const parsedFoodSearch = foodPaginationResponseSchema.parse(foodSearchResponse.body);
  expect(parsedFoodSearch.page).toBe(1);
  expect(parsedFoodSearch.items).toHaveLength(parsedFoodSearch.total);
  expect(parsedFoodSearch.items.some((item) => item.name === newFoodRequest.name)).toBe(false);

  // Confirm the same search finds the name after an allowed, fixture-tracked creation.
  const controlFoodResponse = await mealieApi.createFood(newFoodRequest);
  expect(controlFoodResponse.status).toBe(201);
  const createdFood = foodResponseSchema.parse(controlFoodResponse.body);
  expect(createdFood.name).toBe(newFoodRequest.name);
  const controlSearchResponse = await mealieApi.getFoods(newFoodSearchRequest);
  expect(controlSearchResponse.status).toBe(200);
  const controlSearch = foodPaginationResponseSchema.parse(controlSearchResponse.body);
  expect(controlSearch.items.some((item) => item.name === newFoodRequest.name)).toBe(true);
});