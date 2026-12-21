import { MealieHttpClient } from '../api/clients/mealie-api-client';
import { HttpError, HttpRequestError, type HttpResult } from '../api/clients/http-client';

const uuidV4Pattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class TrackedMealieHttpClient extends MealieHttpClient {
  private readonly recipeIds = new Set<string>();
  private readonly userIds = new Set<string>();
  private readonly foodIds = new Set<string>();
  private readonly unitIds = new Set<string>();
  private readonly shoppingListIds = new Set<string>();
  private readonly createdRecipeIds = new Map<string, string>();

  override async createShoppingList(...args: Parameters<MealieHttpClient['createShoppingList']>) {
    const response = await super.createShoppingList(...args);
    if (response.status < 200 || response.status >= 300) {
      return response;
    }

    const list = response.body;
    if (
      typeof list !== 'object' || list === null ||
      !('id' in list) || typeof list.id !== 'string' ||
      !uuidV4Pattern.test(list.id)
    ) {
      throw new Error('Created shopping list did not return a valid ID; the list could not be tracked.');
    }
    this.shoppingListIds.add(list.id);
    return response;
  }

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

  override async createUnit(...args: Parameters<MealieHttpClient['createUnit']>) {
    const response = await super.createUnit(...args);
    if (response.status < 200 || response.status >= 300) {
      return response;
    }

    const unit = response.body;
    if (
      typeof unit !== 'object' || unit === null ||
      !('id' in unit) || typeof unit.id !== 'string' ||
      !uuidV4Pattern.test(unit.id)
    ) {
      throw new Error('Created unit did not return a valid ID; the unit could not be tracked.');
    }
    this.unitIds.add(unit.id);
    return response;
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
    await this.trackCreatedRecipeSlug(response.body);
    return response;
  }

  async trackCreatedRecipeSlug(slug: string): Promise<void> {
    if (!slug.trim()) {
      throw new Error('Created recipe did not return a valid slug; the recipe could not be tracked.');
    }

    let response: HttpResult<unknown>;
    try {
      response = await super.getRecipe(slug);
    } catch (error) {
      if (!(error instanceof HttpRequestError && error.code === 'ECONNRESET')) {
        throw error;
      }
      // Only retry the read-only tracking lookup, never the creation request.
      console.warn('Recipe tracking GET encountered ECONNRESET; retrying once.');
      response = await super.getRecipe(slug);
    }
    const recipe = response.body;
    if (
      typeof recipe !== 'object' || recipe === null ||
      !('id' in recipe) || typeof recipe.id !== 'string' ||
      !uuidV4Pattern.test(recipe.id)
    ) {
      throw new Error('Created recipe did not return a valid ID; the recipe could not be tracked.');
    }
    this.recipeIds.add(recipe.id);
    this.createdRecipeIds.set(slug, recipe.id);
  }

  getCreatedRecipeId(slug: string): string {
    const id = this.createdRecipeIds.get(slug);
    if (!id) {
      throw new Error('No tracked recipe ID found for the creation slug.');
    }
    return id;
  }

  private async deleteAndVerify(
    deleteResource: () => Promise<HttpResult<unknown>>,
    readResource: () => Promise<HttpResult<unknown>>,
  ): Promise<void> {
    try {
      await deleteResource();
    } catch (error) {
      if (!(error instanceof HttpError && error.status === 404)) {
        throw error;
      }
    }
    const response = await readResource();
    if (response.status !== 404) {
      throw new Error(`Expected HTTP 404 after deletion, received ${response.status}.`);
    }
  }

  async cleanupShoppingLists(): Promise<void> {
    const failures: string[] = [];
    for (const id of this.shoppingListIds) {
      try {
        await this.deleteAndVerify(
          () => super.deleteShoppingList(id),
          () => super.getShoppingList(id, { throwOnError: false }),
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        failures.push(`${id}: ${message}`);
      }
    }
    if (failures.length > 0) {
      throw new Error(`Failed to clean up shopping lists:\n${failures.join('\n')}`);
    }
  }

  async cleanupRecipes(): Promise<void> {
    const failures: string[] = [];
    for (const id of this.recipeIds) {
      try {
        await this.deleteAndVerify(
          () => super.deleteRecipe(id),
          () => super.getRecipe(id, { throwOnError: false }),
        );
      } catch (error) {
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
        await this.deleteAndVerify(
          () => super.deleteFood(id),
          () => super.getFood(id, { throwOnError: false }),
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        failures.push(`${id}: ${message}`);
      }
    }
    if (failures.length > 0) {
      throw new Error(`Failed to clean up foods:\n${failures.join('\n')}`);
    }
  }

  async cleanupUnits(): Promise<void> {
    const failures: string[] = [];
    for (const id of this.unitIds) {
      try {
        await this.deleteAndVerify(
          () => super.deleteUnit(id),
          () => super.getUnit(id, { throwOnError: false }),
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        failures.push(`${id}: ${message}`);
      }
    }
    if (failures.length > 0) {
      throw new Error(`Failed to clean up units:\n${failures.join('\n')}`);
    }
  }
}
