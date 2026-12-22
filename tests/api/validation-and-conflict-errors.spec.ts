import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/auth.fixture';
import { createInitialRecipe, comparableRecipe } from '../../src/test-support/recipe-helpers';
import { createRegisteredUser } from '../../src/test-support/user-helpers';
import {
  recipeResponseSchema,
  type RecipePatchRequest,
  type RecipeReplaceRequest,
} from '../../src/api/schemas/recipes';
import {
  recipePatchErrorCases,
  recipePostErrorCases,
  type ValidationErrorExpectation,
} from '../../src/test-data/mealie/recipe-error-cases';
import { duplicateUserErrorCases } from '../../src/test-data/mealie/user-error-cases';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function expectValidationErrors(body: unknown, expectedErrors: ValidationErrorExpectation[]) {
  if (!isRecord(body) || !Array.isArray(body.detail)) {
    throw new Error('Expected validation errors in an array');
  }

  const errors = body.detail;
  expect(errors).toHaveLength(expectedErrors.length);
  expect(errors).toEqual(
    expect.arrayContaining(expectedErrors.map(error => expect.objectContaining(error))),
  );
}

function getUserIdentity(body: unknown) {
  if (!isRecord(body)) {
    throw new Error('Expected a user response object');
  }

  const { id, username, email } = body;
  if (typeof id !== 'string' || typeof username !== 'string' || typeof email !== 'string') {
    throw new Error('Expected user ID, username, and email to be strings');
  }

  return { id, username, email };
}

const baselineRecipeData: Omit<RecipePatchRequest, 'name'> = {
  description: 'Warm banana oatmeal topped with cinnamon and chopped walnuts.',
  recipeServings: 4,
  recipeYieldQuantity: 4,
  recipeYield: 'bowls',
  prepTimeSeconds: 300,
  performTimeSeconds: 900,
  totalTimeSeconds: 1200,
  recipeIngredient: [
    { quantity: 2, note: 'cups rolled oats' },
    { quantity: 4, note: 'cups milk' },
    { quantity: 2, note: 'ripe bananas, sliced' },
    { quantity: 1, note: 'teaspoon ground cinnamon' },
    { quantity: 2, note: 'tablespoons maple syrup' },
    { quantity: 0.25, note: 'cup chopped walnuts' },
  ],
  recipeInstructions: [
    { text: 'Add the oats and milk to a saucepan and bring to a gentle simmer.' },
    { text: 'Cook for 8 to 10 minutes, stirring often, until the oats are tender.' },
    { text: 'Stir in the sliced bananas, cinnamon, and maple syrup.' },
    { text: 'Divide among bowls and top with chopped walnuts.' },
  ],
};

// Each PATCH case starts with a populated recipe; rejected changes must leave its persisted data unchanged.
test.describe('Recipe PATCH validation errors', () => {
  for (const patchErrorCase of recipePatchErrorCases) {
    test(`rejects a PATCH ${patchErrorCase.name}`, async ({ mealieApi }) => {
      const { recipeId, initialRecipe } = await createInitialRecipe(
        `TC_recipe_${patchErrorCase.name}`,
        mealieApi,
        baselineRecipeData,
      );

      const patchResponse = await mealieApi.patchRecipeRaw(recipeId, patchErrorCase.body, { throwOnError: false });
      expect(patchResponse.status).toBe(patchErrorCase.expectedStatus);
      expect(patchResponse.headers['content-type']).toContain(patchErrorCase.expectedContentType);
      expectValidationErrors(patchResponse.body, patchErrorCase.expectedErrors);

      const getResponse = await mealieApi.getRecipe(recipeId);
      expect(getResponse.status).toBe(200);
      expect(getResponse.headers['content-type']).toContain('application/json');
      const persistedRecipe = recipeResponseSchema.parse(getResponse.body);
      expect(comparableRecipe(persistedRecipe)).toEqual(comparableRecipe(initialRecipe));
    });
  }
});

// Includes both schema validation failures and the observed slug-generation failure for punctuation-only names.
test.describe('Recipe POST validation errors', () => {
  for (const postErrorCase of recipePostErrorCases) {
    test(`rejects recipe creation ${postErrorCase.name}`, async ({ mealieApi }) => {
      const createResponse = await mealieApi.createRecipeRaw(postErrorCase.body, { throwOnError: false });
      expect(createResponse.status).toBe(postErrorCase.expectedStatus);
      expect(createResponse.headers['content-type']).toContain(postErrorCase.expectedContentType);

      if (postErrorCase.expectedError.kind === 'validation') {
        expectValidationErrors(createResponse.body, postErrorCase.expectedError.errors);
      } else {
        expect(createResponse.body).toMatchObject({
          detail: {
            error: true,
            exception: null,
            message: 'Unable to generate recipe slug',
          },
        });
      }
    });
  }
});

test('rejects a PUT replacement that omits the recipe name', async ({ mealieApi }) => {
  const replacementRecipeData: Omit<RecipeReplaceRequest, 'name'> = {
    description: 'Simple avocado toast with lemon and chili flakes.',
    recipeServings: 2,
    prepTimeSeconds: 300,
    performTimeSeconds: 300,
    totalTimeSeconds: 600,
    recipeIngredient: [
      { quantity: 2, note: 'slices whole-grain bread' },
      { quantity: 1, note: 'ripe avocado' },
      { quantity: 0.5, note: 'teaspoon chili flakes' },
    ],
    recipeInstructions: [
      { text: 'Toast the bread until crisp.' },
      { text: 'Mash the avocado and spread it over the toast.' },
    ],
  };

  const { recipeId, initialRecipe } = await createInitialRecipe('TC_recipe_03', mealieApi, baselineRecipeData);

  // The rejected full replacement must not change the existing recipe.
  const replaceResponse = await mealieApi.replaceRecipeRaw(
    recipeId,
    replacementRecipeData,
    { throwOnError: false },
  );
  expect(replaceResponse.status).toBe(422);
  expect(replaceResponse.headers['content-type']).toContain('application/json');
  expect(replaceResponse.body).toMatchObject({
    detail: {
      error: true,
      exception: null,
      message: 'Recipe name is required. PUT replaces the entire recipe; use PATCH to update only some fields.',
    },
  });

  const getResponse = await mealieApi.getRecipe(recipeId);
  expect(getResponse.status).toBe(200);
  expect(getResponse.headers['content-type']).toContain('application/json');
  const persistedRecipe = recipeResponseSchema.parse(getResponse.body);
  expect(comparableRecipe(persistedRecipe)).toEqual(comparableRecipe(initialRecipe));
});

// Each case creates a unique user; only the tested field conflicts, and the original identity must remain unchanged.
test.describe('Duplicate user creation errors', () => {
  for (const duplicateUserCase of duplicateUserErrorCases) {
    test(`rejects user creation with a ${duplicateUserCase.name}`, async ({ mealieApi }) => {
      const suffix = randomUUID();
      const [existingUser, duplicateUser] = [
        duplicateUserCase.existingUser,
        duplicateUserCase.duplicateUser,
      ].map(user => ({
        ...user,
        username: `${user.username}-${suffix}`,
        email: user.email.replace('@', `-${suffix}@`),
      }));

      const { id: existingUserId } = await createRegisteredUser(mealieApi, existingUser);
      const getUserBeforeResponse = await mealieApi.getUser(existingUserId);
      expect(getUserBeforeResponse.status).toBe(200);
      expect(getUserBeforeResponse.headers['content-type']).toContain('application/json');
      const originalIdentity = getUserIdentity(getUserBeforeResponse.body);

      const groupToken = await mealieApi.createInviteToken();
      const createUserResponse = await mealieApi.createUser(
        { ...duplicateUser, groupToken },
        {
          throwOnError: false,
          headers: { 'Accept-Language': 'en-US' },
        },
      );
      expect(createUserResponse.status).toBe(duplicateUserCase.expectedStatus);
      expect(createUserResponse.headers['content-type']).toContain(duplicateUserCase.expectedContentType);
      const body = createUserResponse.body;
      if (!isRecord(body) || !isRecord(body.detail)) {
        throw new Error('Expected an object conflict detail');
      }
      expect(
        body.detail.message === duplicateUserCase.expectedMessage,
        `Expected ${duplicateUserCase.name} message`,
      ).toBe(true);

      const getUserAfterResponse = await mealieApi.getUser(existingUserId);
      expect(getUserAfterResponse.status).toBe(200);
      expect(getUserAfterResponse.headers['content-type']).toContain('application/json');
      expect(getUserIdentity(getUserAfterResponse.body)).toEqual(originalIdentity);
    });
  }
});
