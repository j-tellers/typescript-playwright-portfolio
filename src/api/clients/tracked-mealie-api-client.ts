import { MealieHttpClient } from './mealie-api-client';
import { HttpError, HttpRequestError, type HttpResult } from './http-client';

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
    this.trackCreatedId(response, this.shoppingListIds, 'shopping list');
    return response;
  }

  override async createFood(...args: Parameters<MealieHttpClient['createFood']>) {
    const response = await super.createFood(...args);
    this.trackCreatedFood(response);
    return response;
  }

  private trackCreatedId(
    response: HttpResult<unknown>,
    ids: Set<string>,
    resourceName: string,
  ): void {
    if (response.status < 200 || response.status >= 300) {
      return;
    }

    const resource = response.body;
    if (
      typeof resource !== 'object' || resource === null ||
      !('id' in resource) || typeof resource.id !== 'string' ||
      !uuidV4Pattern.test(resource.id)
    ) {
      throw new Error(`Created ${resourceName} did not return a valid ID; the ${resourceName} could not be tracked.`);
    }
    ids.add(resource.id);
  }

  trackCreatedFood(response: HttpResult<unknown>): void {
    this.trackCreatedId(response, this.foodIds, 'food');
  }

  override async createUnit(...args: Parameters<MealieHttpClient['createUnit']>) {
    const response = await super.createUnit(...args);
    this.trackCreatedId(response, this.unitIds, 'unit');
    return response;
  }

  override async createUser(...args: Parameters<MealieHttpClient['createUser']>) {
    const response = await super.createUser(...args);
    this.trackCreatedId(response, this.userIds, 'user');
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

  private async cleanupTrackedResources(
    ids: Set<string>,
    resource: string,
    cleanup: (id: string) => Promise<void>,
  ): Promise<void> {
    const failures: string[] = [];
    for (const id of ids) {
      try {
        await cleanup(id);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        failures.push(`${id}: ${message}`);
      }
    }
    if (failures.length > 0) {
      throw new Error(`Failed to clean up ${resource}:\n${failures.join('\n')}`);
    }
  }

  cleanupShoppingLists(): Promise<void> {
    return this.cleanupTrackedResources(this.shoppingListIds, 'shopping lists', (id) =>
      this.deleteAndVerify(
        () => super.deleteShoppingList(id),
        () => super.getShoppingList(id, { throwOnError: false }),
      ),
    );
  }

  cleanupRecipes(): Promise<void> {
    return this.cleanupTrackedResources(this.recipeIds, 'recipes', (id) =>
      this.deleteAndVerify(
        () => super.deleteRecipe(id),
        () => super.getRecipe(id, { throwOnError: false }),
      ),
    );
  }

  cleanupUsers(): Promise<void> {
    return this.cleanupTrackedResources(this.userIds, 'users', async (id) => {
      try {
        await super.deleteUser(id);
      } catch (error) {
        if (!(error instanceof HttpError && error.status === 404)) {
          throw error;
        }
      }
    });
  }

  cleanupFoods(): Promise<void> {
    return this.cleanupTrackedResources(this.foodIds, 'foods', (id) =>
      this.deleteAndVerify(
        () => super.deleteFood(id),
        () => super.getFood(id, { throwOnError: false }),
      ),
    );
  }

  cleanupUnits(): Promise<void> {
    return this.cleanupTrackedResources(this.unitIds, 'units', (id) =>
      this.deleteAndVerify(
        () => super.deleteUnit(id),
        () => super.getUnit(id, { throwOnError: false }),
      ),
    );
  }
}
