import { expect, test } from '../../src/fixtures/auth.fixture';
import { comparableRecipe, createInitialRecipe } from '../../src/test-support/recipe-helpers';
import { validationErrorResponseSchema } from '../../src/api/schemas/errors';
import { recipeResponseSchema, type RecipePatchRequest } from '../../src/api/schemas/recipes';
import { recipeDurationBoundaryCases } from '../../src/test-data/mealie/recipe-duration-boundary-cases';
import type { ValidationErrorExpectation } from '../../src/test-data/mealie/recipe-error-cases';

function expectValidationErrors(body: unknown, expectedErrors: ValidationErrorExpectation[]) {
  const errors = validationErrorResponseSchema.parse(body).detail;
  expect(errors).toHaveLength(expectedErrors.length);
  expect(errors).toEqual(
    expect.arrayContaining(expectedErrors.map(error => expect.objectContaining(error))),
  );
}

const baselineRecipeData: Omit<RecipePatchRequest, 'name'> = {
  description: 'A populated recipe for instruction duration boundaries.',
  recipeServings: 2,
  recipeYieldQuantity: 2,
  recipeYield: 'servings',
  prepTimeSeconds: 300,
  performTimeSeconds: 600,
  totalTimeSeconds: 900,
  recipeIngredient: [
    { quantity: 1, note: 'cup of oats' },
    { quantity: 2, note: 'cups of milk' },
  ],
  recipeInstructions: [
    { text: 'Mix the ingredients.', durationSeconds: 5 },
  ],
};

// Each case patches a tracked recipe and verifies the response and final persisted state.
test.describe('Recipe instruction duration boundaries', () => {
  for (const boundaryCase of recipeDurationBoundaryCases) {
    test(boundaryCase.name, async ({ mealieApi }) => {
      const { recipeId, initialRecipe } = await createInitialRecipe(
        'TC_recipe_duration_boundary',
        mealieApi,
        baselineRecipeData,
      );
      const baseline = comparableRecipe(initialRecipe);
      const patchResponse = await mealieApi.patchRecipeRaw(
        recipeId,
        {
          recipeInstructions: [
            { text: 'Candidate', durationSeconds: boundaryCase.durationSeconds },
          ],
        },
        { throwOnError: false },
      );

      expect(patchResponse.status).toBe(boundaryCase.expectedStatus);
      expect(patchResponse.headers['content-type']).toContain('application/json');

      let expectedState: ReturnType<typeof comparableRecipe> = baseline;
      if (boundaryCase.kind === 'accepted') {
        // Compare accepted responses against the state expected after target normalization.
        expectedState = {
          ...baseline,
          recipeInstructions: [
            { text: 'Candidate', durationSeconds: boundaryCase.expectedDuration },
          ],
        };
        const patchedRecipe = recipeResponseSchema.parse(patchResponse.body);
        expect(patchedRecipe.id).toBe(recipeId);
        expect(comparableRecipe(patchedRecipe)).toEqual(expectedState);
      } else {
        expectValidationErrors(patchResponse.body, [boundaryCase.expectedError]);
      }

      const getResponse = await mealieApi.getRecipe(recipeId);
      expect(getResponse.status).toBe(200);
      expect(getResponse.headers['content-type']).toContain('application/json');
      const persistedRecipe = recipeResponseSchema.parse(getResponse.body);
      expect(persistedRecipe.id).toBe(recipeId);
      expect(comparableRecipe(persistedRecipe)).toEqual(expectedState);
    });
  }
});
