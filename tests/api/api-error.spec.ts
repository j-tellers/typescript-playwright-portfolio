import { expect, test } from '../../src/fixtures/fixtures';
import { createInitialRecipe } from '../../src/fixtures/recipe-factory';
import { recipeResponseSchema, type RecipePatchRequest, type RecipePostRequest } from '../../src/api/schemas/recipes';
import { recipePatchErrorCases, recipePostErrorCases } from '../../src/test-data/mealie/recipe-error-cases';

const baselineRecipeData: Omit<RecipePatchRequest, 'name'> = {
  description: 'Original description',
  recipeInstructions: [{ text: 'Original instruction' }],
};

test.describe('Recipe PATCH validation errors', () => {
  for (const patchErrorCase of recipePatchErrorCases) {
    test(`rejects ${patchErrorCase.name}`, async ({ mealieApi }) => {
      const { recipeId, initialRecipe } = await createInitialRecipe(`TC_recipe_${patchErrorCase.name}`, mealieApi, baselineRecipeData);

      const patchResponse = await mealieApi.patchRecipe(recipeId, patchErrorCase.body as RecipePatchRequest, { throwOnError: false });
      expect(patchResponse.status).toBe(patchErrorCase.expectedStatus);
      expect(patchResponse.headers['content-type']).toContain(patchErrorCase.expectedContentType);
      expect(patchResponse.body).toMatchObject(patchErrorCase.expectedBody);

      const persistedRecipeResponse = await mealieApi.getRecipe(recipeId);
      expect(persistedRecipeResponse.status).toBe(200);
      expect(recipeResponseSchema.parse(persistedRecipeResponse.body)).toEqual(initialRecipe);
    });
  }
});

test.describe('Recipe POST validation errors', () => {
  for (const postErrorCase of recipePostErrorCases) {
    test(`rejects ${postErrorCase.name}`, async ({ mealieApi }) => {
      const postResponse = await mealieApi.createRecipe(postErrorCase.body as RecipePostRequest, { throwOnError: false });
      expect(postResponse.status).toBe(postErrorCase.expectedStatus);
      expect(postResponse.headers['content-type']).toContain(postErrorCase.expectedContentType);

      const responseBody = postResponse.body;
      if (typeof responseBody !== 'object' || responseBody === null || Array.isArray(responseBody)) {
        throw new Error('Expected an object error response body');
      }
      expect(responseBody).toMatchObject(postErrorCase.expectedBody);
    });
  }
});