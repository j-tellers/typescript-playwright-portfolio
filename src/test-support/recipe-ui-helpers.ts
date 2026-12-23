import { expect, type Page } from '@playwright/test';
import { recipeResponseSchema } from '../api/schemas/recipes';
import type { TrackedMealieHttpClient } from '../api/clients/tracked-mealie-api-client';
import type { RecipeCreatePage } from '../pages/recipe-create';
import { RecipeEditPage } from '../pages/recipe-edit';

export async function createAndTrackUiRecipe(
  page: Page,
  recipeCreate: RecipeCreatePage,
  mealieApi: TrackedMealieHttpClient,
): Promise<string> {
  await recipeCreate.clickCreateRecipeButton();
  await RecipeEditPage.attach(page);
  const slug = new URL(page.url()).pathname.split('/').pop();
  if (!slug) {
    throw new Error('The recipe editor URL did not contain a recipe slug.');
  }
  const decodedSlug = decodeURIComponent(slug);
  await mealieApi.trackCreatedRecipeSlug(decodedSlug);
  return mealieApi.getCreatedRecipeId(decodedSlug);
}

export async function expectSavedRecipeName(
  mealieApi: TrackedMealieHttpClient,
  recipeId: string,
  name: string,
): Promise<void> {
  const response = await mealieApi.getRecipe(recipeId);
  expect(response.status).toBe(200);
  expect(recipeResponseSchema.parse(response.body).name).toBe(name);
}
