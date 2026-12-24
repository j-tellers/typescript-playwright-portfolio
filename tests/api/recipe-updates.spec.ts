import { expect, test } from '../../src/fixtures/auth.fixture';
import { createInitialRecipe } from '../../src/test-support/recipe-helpers';
import { objectDetailErrorSchema } from '../../src/api/schemas/errors';
import { recipeResponseSchema, type BasicRecipe } from '../../src/api/schemas/recipes';

const recipeData: Omit<BasicRecipe, 'name'> = {
  description: 'A basic recipe.',
  recipeServings: 4,
  recipeYieldQuantity: 4,
  recipeYield: 'servings',
  prepTimeSeconds: 900,
  performTimeSeconds: 1200,
  totalTimeSeconds: 2100,
  recipeIngredient: [
    { quantity: 2, note: 'cups of flour' },
    { quantity: 1, note: 'cup of water' },
    { quantity: 1, note: 'teaspoon of salt' },
    { quantity: 1, note: 'teaspoon of yeast' },
    { quantity: 1, note: 'tablespoon of oil' },
  ],
  recipeInstructions: [
    { text: 'Mix the flour, salt, and yeast.' },
    { text: 'Preheat the oven.' },
    { text: 'Add the water and oil.' },
    { text: 'Knead the dough.' },
    { text: 'Bake until cooked.' },
  ],
  nutrition: {
    calories: '200',
    carbohydrateContent: '30',
    fatContent: '5',
    sodiumContent: '100',
  },
  settings: { public: true, showNutrition: true },
};

// Each workflow starts with a fixture-tracked recipe and verifies the resulting saved state.
test.describe('Recipe API workflows', () => {
  test('partially updates a recipe while preserving existing data', async ({ mealieApi }) => {
    const recipePatch: Partial<BasicRecipe> = {
      description: 'An updated description for the recipe.',
      prepTimeSeconds: 1100,
      totalTimeSeconds: 2300,
    };
    // The expected values come from the input; unpatched fields must remain unchanged.
    const { recipeId, expectedRecipe, initialRecipe } = await createInitialRecipe('TC_recipe_01', mealieApi, recipeData);

    const patchResponse = await mealieApi.patchRecipe(recipeId, recipePatch);
    expect(patchResponse.status).toBe(200);
    expect(patchResponse.headers['content-type']).toContain('application/json');
    const patchedRecipe = recipeResponseSchema.parse(patchResponse.body);
    expect(patchedRecipe).toMatchObject({
      id: initialRecipe.id,
      description: recipePatch.description,
      prepTimeSeconds: recipePatch.prepTimeSeconds,
      totalTimeSeconds: recipePatch.totalTimeSeconds,
    });

    const getResponse = await mealieApi.getRecipe(recipeId);
    expect(getResponse.status).toBe(200);
    expect(getResponse.headers['content-type']).toContain('application/json');

    const persistedPatchedRecipe = recipeResponseSchema.parse(getResponse.body);
    expect(persistedPatchedRecipe.id).toBe(initialRecipe.id);
    expect(persistedPatchedRecipe.slug).toBe(initialRecipe.slug);
    expect(persistedPatchedRecipe).toMatchObject({
      ...expectedRecipe,
      description: recipePatch.description,
      prepTimeSeconds: recipePatch.prepTimeSeconds,
      totalTimeSeconds: recipePatch.totalTimeSeconds,
    });
  });

  test('replaces the full recipe and resets omitted fields', async ({ mealieApi }) => {
    const replacementRecipeData: Omit<BasicRecipe, 'name' | 'recipeInstructions'> = {
      description: 'A banana oatmeal recipe for the PUT test.',
      recipeYield: 'bowls',
      prepTimeSeconds: 300,
      performTimeSeconds: 600,
      totalTimeSeconds: 900,
      recipeIngredient: [
        { quantity: 1, note: 'cup of oats' },
        { quantity: 2, note: 'cups of milk' },
        { quantity: 1, note: 'banana' },
      ],
      nutrition: {
        calories: '350',
        carbohydrateContent: '55',
        fatContent: '8',
      },
      settings: { public: true, showNutrition: false },
    };
    const { recipeId, expectedRecipe, initialRecipe } = await createInitialRecipe('TC_recipe_02', mealieApi, recipeData);

    // PUT replaces the full recipe; the GET checks that omitted fields are reset by the target.
    const replacement = { ...replacementRecipeData, name: expectedRecipe.name };
    const replaceResponse = await mealieApi.replaceRecipe(recipeId, replacement);
    expect(replaceResponse.status).toBe(200);
    expect(replaceResponse.headers['content-type']).toContain('application/json');
    const replacementResponseRecipe = recipeResponseSchema.parse(replaceResponse.body);
    expect(replacementResponseRecipe).toMatchObject({
      id: initialRecipe.id,
      slug: initialRecipe.slug,
      name: replacement.name,
      description: replacement.description,
      recipeServings: 0,
      recipeYieldQuantity: 0,
      recipeInstructions: [],
    });

    const getResponse = await mealieApi.getRecipe(recipeId);
    expect(getResponse.status).toBe(200);
    expect(getResponse.headers['content-type']).toContain('application/json');

    const replacedRecipe = recipeResponseSchema.parse(getResponse.body);
    expect(replacedRecipe).toMatchObject({
      ...replacement,
      id: initialRecipe.id,
      slug: initialRecipe.slug,
      recipeInstructions: [],
      recipeServings: 0,
      recipeYieldQuantity: 0,
      nutrition: { ...replacement.nutrition, sodiumContent: null },
    });
    expect(replacedRecipe.recipeIngredient).not.toContainEqual(
      expect.objectContaining({ note: 'cups of flour' }),
    );
  });

  test('renames a recipe and updates its slug', async ({ mealieApi }) => {
    const { recipeId, initialRecipe } = await createInitialRecipe('TC_recipe_03', mealieApi, recipeData);

    // The ID remains the stable identity while the old slug stops resolving and the new one works.
    const newName = `${initialRecipe.name}_renamed`;
    const patchResponse = await mealieApi.patchRecipe(recipeId, { name: newName });
    expect(patchResponse.status).toBe(200);
    expect(patchResponse.headers['content-type']).toContain('application/json');

    const patchedRecipe = recipeResponseSchema.parse(patchResponse.body);
    expect(patchedRecipe.id).toBe(recipeId);
    expect(patchedRecipe.slug).not.toBe(initialRecipe.slug);

    const getResponse = await mealieApi.getRecipe(recipeId);
    expect(getResponse.status).toBe(200);
    expect(getResponse.headers['content-type']).toContain('application/json');

    const updatedRecipe = recipeResponseSchema.parse(getResponse.body);
    expect(updatedRecipe).toMatchObject({
      id: initialRecipe.id,
      name: newName,
      slug: patchedRecipe.slug,
    });

    const getOldSlugResponse = await mealieApi.getRecipeBySlug(initialRecipe.slug, { throwOnError: false });
    expect(getOldSlugResponse.status).toBe(404);
    const oldSlugError = objectDetailErrorSchema.parse(getOldSlugResponse.body);
    expect(oldSlugError.detail.message).toBe('No Entry Found');

    const getNewSlugResponse = await mealieApi.getRecipeBySlug(updatedRecipe.slug);
    expect(getNewSlugResponse.status).toBe(200);
    expect(getNewSlugResponse.headers['content-type']).toContain('application/json');

    const newSlugRecipe = recipeResponseSchema.parse(getNewSlugResponse.body);
    expect(newSlugRecipe).toMatchObject({ id: updatedRecipe.id, name: updatedRecipe.name });
  });

  test('updates ingredients and instructions in the supplied order', async ({ mealieApi }) => {
    const collectionRecipePatch: Pick<BasicRecipe, 'recipeIngredient' | 'recipeInstructions'> = {
      recipeIngredient: [
        { quantity: 1, note: 'teaspoon of yeast' },
        { quantity: 3, note: 'cups of flour' },
        { quantity: 1, note: 'cup of milk' },
        { quantity: 1, note: 'tablespoon of oil' },
        { quantity: 1, note: 'teaspoon of salt' },
      ],
      recipeInstructions: [
        { text: 'Preheat the oven.' },
        { text: 'Mix the flour, salt, and yeast.' },
        { text: 'Add the milk and oil.' },
        { text: 'Knead the dough.' },
        { text: 'Bake until cooked.' },
      ],
    };
    const { recipeId, initialRecipe } = await createInitialRecipe('TC_recipe_04', mealieApi, recipeData);

    const patchResponse = await mealieApi.patchRecipe(recipeId, collectionRecipePatch);
    expect(patchResponse.status).toBe(200);
    expect(patchResponse.headers['content-type']).toContain('application/json');
    const patchedRecipe = recipeResponseSchema.parse(patchResponse.body);
    expect(patchedRecipe.recipeIngredient).toHaveLength(collectionRecipePatch.recipeIngredient.length);
    expect(patchedRecipe.recipeInstructions).toHaveLength(collectionRecipePatch.recipeInstructions.length);
    expect(patchedRecipe).toMatchObject({
      id: initialRecipe.id,
      ...collectionRecipePatch,
    });

    const getResponse = await mealieApi.getRecipe(recipeId);
    expect(getResponse.status).toBe(200);
    expect(getResponse.headers['content-type']).toContain('application/json');

    const revisedRecipe = recipeResponseSchema.parse(getResponse.body);
    expect(revisedRecipe.recipeIngredient).toHaveLength(collectionRecipePatch.recipeIngredient.length);
    expect(revisedRecipe.recipeInstructions).toHaveLength(collectionRecipePatch.recipeInstructions.length);
    expect(revisedRecipe).toMatchObject({
      id: initialRecipe.id,
      recipeIngredient: collectionRecipePatch.recipeIngredient,
      recipeInstructions: collectionRecipePatch.recipeInstructions,
    });
  });
});