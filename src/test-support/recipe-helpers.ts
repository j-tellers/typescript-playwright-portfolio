import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import type { z } from 'zod';
import { recipeResponseSchema, type RecipePatchRequest } from '../api/schemas/recipes';
import type { TrackedMealieHttpClient } from '../api/clients/tracked-mealie-api-client';

export type RecipeInput = {
  name: string;
  data: Omit<RecipePatchRequest, 'name'>;
};

export async function createRecipes(
  mealieApi: TrackedMealieHttpClient,
  input: RecipeInput | RecipeInput[],
): Promise<{ id: string; slug: string; name: string }[]> {
  const recipes = Array.isArray(input) ? input : [input];
  const createdRecipes: { id: string; slug: string; name: string }[] = [];

  for (const recipe of recipes) {
    const name = `${recipe.name} ${randomUUID()}`;
    const created = await mealieApi.createRecipe({ name });

    if (typeof created.body !== 'string' || !created.body) {
      throw new Error('Recipe creation did not return a valid slug.');
    }

    const id = mealieApi.getCreatedRecipeId(created.body);
    const patchResponse = await mealieApi.patchRecipe(id, { ...recipe.data, name });
    const patchedRecipe = recipeResponseSchema.parse(patchResponse.body);
    expect(patchedRecipe).toMatchObject({ id, name });
    createdRecipes.push({ id, slug: created.body, name });
  }

  return createdRecipes;
}

// Compare the values used by the error tests, not generated IDs or timestamps.
export function comparableRecipe(recipe: z.infer<typeof recipeResponseSchema>) {
  return {
    name: recipe.name,
    description: recipe.description,
    recipeServings: recipe.recipeServings,
    recipeYieldQuantity: recipe.recipeYieldQuantity,
    recipeYield: recipe.recipeYield,
    prepTimeSeconds: recipe.prepTimeSeconds,
    performTimeSeconds: recipe.performTimeSeconds,
    totalTimeSeconds: recipe.totalTimeSeconds,
    recipeIngredient: recipe.recipeIngredient.map(({ quantity, note }) => ({ quantity, note })),
    recipeInstructions: recipe.recipeInstructions.map(({ text, durationSeconds }) => ({ text, durationSeconds })),
  };
}

export async function createInitialRecipe(
  recipeNamePrefix: string,
  mealieApi: TrackedMealieHttpClient,
  initialRecipeData: Omit<RecipePatchRequest, 'name'>,
) {
  const [{ id: recipeId, name }] = await createRecipes(mealieApi, { name: recipeNamePrefix, data: initialRecipeData });
  const initialRecipeResponse = await mealieApi.getRecipe(recipeId);
  expect(initialRecipeResponse.status).toBe(200);

  const initialRecipe = recipeResponseSchema.parse(initialRecipeResponse.body);
  const expectedRecipe = { ...initialRecipeData, name };
  expect(initialRecipe).toMatchObject(expectedRecipe);

  return { recipeId, expectedRecipe, initialRecipe };
}
