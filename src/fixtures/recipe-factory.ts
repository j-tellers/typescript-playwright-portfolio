import { expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { recipeResponseSchema, type RecipePatchRequest } from '../api/schemas/recipes';
import type { TrackedMealieHttpClient } from './tracked-mealie-api-client';
import type { z } from 'zod';

type RecipeInput = {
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
    await mealieApi.patchRecipe(id, { ...recipe.data, name });
    createdRecipes.push({ id, slug: created.body, name });
  }

  return createdRecipes;
}

// Mealie regenerates each ingredient's frontend-only referenceId on every read; it is not persisted recipe data.
export function comparableRecipe(recipe: z.infer<typeof recipeResponseSchema>) {
  return {
    ...recipe,
    recipeIngredient: recipe.recipeIngredient.map(({ referenceId: _referenceId, ...ingredient }) => ingredient),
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
