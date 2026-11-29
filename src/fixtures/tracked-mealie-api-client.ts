import { MealieHttpClient } from '../api/clients/mealie-api-client';
import { HttpError, type HttpResult } from '../api/clients/http-client';

const uuidV4Pattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class TrackedMealieHttpClient extends MealieHttpClient {
  private readonly recipeIds = new Set<string>();
  private readonly userIds = new Set<string>();
  private readonly foodIds = new Set<string>();
  private readonly createdRecipeIds = new Map<string, string>();

  override async createFood(...args: Parameters<MealieHttpClient['createFood']>) {
    const response = await super.createFood(...args);
    this.trackCreatedFood(response);
    return response;
  }

  trackCreatedFood(response: HttpResult<unknown>): void {
    if (response.status < 200 || response.status >= 300) {
      return;
    }

    const food = response.body;
    if (
      typeof food !== 'object' || food === null ||
      !('id' in food) || typeof food.id !== 'string' ||
      !uuidV4Pattern.test(food.id)
    ) {
      throw new Error('Created food did not return a valid ID; the food could not be tracked.');
    }
    this.foodIds.add(food.id);
  }

  override async createUser(...args: Parameters<MealieHttpClient['createUser']>) {
    const response = await super.createUser(...args);
    if (response.status < 200 || response.status >= 300) {
      return response;
    }

    const user = response.body;
    if (
      typeof user !== 'object' || user === null ||
      !('id' in user) || typeof user.id !== 'string' ||
      !uuidV4Pattern.test(user.id)
    ) {
      throw new Error('Created user did not return a valid ID; the user could not be tracked.');
    }
    this.userIds.add(user.id);
    return response;
  }

  override async createRecipeRaw(...args: Parameters<MealieHttpClient['createRecipeRaw']>) {
    const response = await super.createRecipeRaw(...args);
    if (response.status < 200 || response.status >= 300) {
      return response;
    }

    if (typeof response.body !== 'string' || !response.body) {
      throw new Error('Recipe creation did not return a valid slug; the recipe could not be tracked.');
    }
    const recipe = (await super.getRecipe(response.body)).body;
    if (
      typeof recipe !== 'object' || recipe === null ||
      !('id' in recipe) || typeof recipe.id !== 'string' ||
      !uuidV4Pattern.test(recipe.id)
    ) {
      throw new Error('Created recipe did not return a valid ID; the recipe could not be tracked.');
    }
    this.recipeIds.add(recipe.id);
    this.createdRecipeIds.set(response.body, recipe.id);
    return response;
  }

  getCreatedRecipeId(slug: string): string {
    const id = this.createdRecipeIds.get(slug);
    if (!id) {
      throw new Error('No tracked recipe ID found for the creation slug.');
    }
    return id;
  }

  async cleanupRecipes(): Promise<void> {
    const failures: string[] = [];
    for (const id of this.recipeIds) {
      try {
        await super.deleteRecipe(id);
      } catch (error) {
        if (error instanceof HttpError && error.status === 404) {
          continue;
        }
        const message = error instanceof Error ? error.message : String(error);
        failures.push(`${id}: ${message}`);
      }
    }
    if (failures.length > 0) {
      throw new Error(`Failed to clean up recipes:\n${failures.join('\n')}`);
    }
  }

  async cleanupUsers(): Promise<void> {
    const failures: string[] = [];
    for (const id of this.userIds) {
      try {
        await super.deleteUser(id);
      } catch (error) {
        if (error instanceof HttpError && error.status === 404) {
          continue;
        }
        const message = error instanceof Error ? error.message : String(error);
        failures.push(`${id}: ${message}`);
      }
    }
    if (failures.length > 0) {
      throw new Error(`Failed to clean up users:\n${failures.join('\n')}`);
    }
  }

  async cleanupFoods(): Promise<void> {
    const failures: string[] = [];
    for (const id of this.foodIds) {
      try {
        await super.deleteFood(id);
      } catch (error) {
        if (error instanceof HttpError && error.status === 404) {
          continue;
        }
        const message = error instanceof Error ? error.message : String(error);
        failures.push(`${id}: ${message}`);
      }
    }
    if (failures.length > 0) {
      throw new Error(`Failed to clean up foods:\n${failures.join('\n')}`);
    }
  }
}
