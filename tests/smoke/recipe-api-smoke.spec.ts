import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/auth.fixture';
import { recipeResponseSchema, type BasicRecipe } from '../../src/api/schemas/recipes';
import { objectDetailErrorSchema } from '../../src/api/schemas/errors';

const buildBasicRecipe = (name: string): BasicRecipe => {
  return {
    name,
    description: 'A basic recipe created by the API smoke check.',
    recipeServings: 4,
    recipeYieldQuantity: 4,
    recipeYield: 'servings',
    prepTimeSeconds: 900,
    performTimeSeconds: 1200,
    totalTimeSeconds: 2100,
    recipeIngredient: [
      { quantity: 2, note: 'cups of flour' },
      { quantity: 1, note: 'cup of water' },
    ],
    recipeInstructions: [
      { text: 'Mix the flour and water.' },
      { text: 'Bake until cooked.' },
    ],
    nutrition: {
      calories: '200',
      carbohydrateContent: '30',
      fatContent: '5',
      sodiumContent: '100',
    },
    settings: { public: false, showNutrition: true },
  };
};

test.describe('Recipe API smoke check', () => {
  test('creates, updates, retrieves, and deletes a recipe', async ({ mealieApi }) => {
    const name = `API smoke ${randomUUID()}`;
    const recipe = buildBasicRecipe(name);

    // The fixture tracks the recipe for failure cleanup; this smoke path also exercises normal deletion.
    const createResponse = await mealieApi.createRecipe({ name });
    expect(createResponse.status).toBe(201);
    expect(createResponse.headers['content-type']).toContain('application/json');
    if (typeof createResponse.body !== 'string') {
      throw new Error('Expected a recipe slug string');
    }
    expect(createResponse.body).not.toBe('');

    const createdSlug = createResponse.body;
    const createdId = mealieApi.getCreatedRecipeId(createdSlug);
    const patchResponse = await mealieApi.patchRecipe(createdId, recipe);
    expect(patchResponse.status).toBe(200);
    expect(patchResponse.headers['content-type']).toContain('application/json');
    const patchedRecipe = recipeResponseSchema.parse(patchResponse.body);
    expect(patchedRecipe.id).toBe(createdId);
    expect(patchedRecipe.slug).toBe(createdSlug);
    expect(patchedRecipe).toMatchObject({ ...recipe });

    const getResponse = await mealieApi.getRecipe(createdId);
    expect(getResponse.status).toBe(200);
    expect(getResponse.headers['content-type']).toContain('application/json');
    const retrievedRecipe = recipeResponseSchema.parse(getResponse.body);
    expect(retrievedRecipe.id).toBe(createdId);
    expect(retrievedRecipe.slug).toBe(createdSlug);
    expect(retrievedRecipe).toMatchObject({ ...recipe });

    const deleteResponse = await mealieApi.deleteRecipe(createdId);
    expect(deleteResponse.status).toBe(200);
    expect(deleteResponse.headers['content-type']).toContain('application/json');
    expect(recipeResponseSchema.parse(deleteResponse.body).id).toBe(createdId);

    const getDeletedResponse = await mealieApi.getRecipe(createdId, {
      throwOnError: false,
      headers: { 'Accept-Language': 'en-US' },
    });
    expect(getDeletedResponse.status).toBe(404);
    const notFoundError = objectDetailErrorSchema.parse(getDeletedResponse.body);
    expect(notFoundError.detail.error).toBe(true);
    expect(notFoundError.detail.message).toBe('No Entry Found');
  });
});