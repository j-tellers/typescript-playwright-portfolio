import { randomUUID } from 'node:crypto';
import type { HttpResult } from '../api/clients/http-client';
import type { TrackedMealieHttpClient } from '../api/clients/tracked-mealie-api-client';

async function createNamedItems(
  names: string[],
  create: (name: string) => Promise<HttpResult<unknown>>,
): Promise<{ name: string }[]> {
  const items: { name: string }[] = [];

  for (const name of names) {
    if (!name.trim()) {
      throw new Error('Ingredient and unit names must not be empty.');
    }

    const uniqueName = `${name} ${randomUUID()}`;
    const response = await create(uniqueName);
    const item = response.body;
    if (
      typeof item !== 'object' || item === null ||
      !('name' in item) || item.name !== uniqueName
    ) {
      throw new Error('Created ingredient or unit did not return its expected name.');
    }
    items.push({ name: item.name });
  }

  return items;
}

export function createFoods(mealieApi: TrackedMealieHttpClient, names: string[]) {
  return createNamedItems(names, (name) => mealieApi.createFood({ name }));
}

export function createUnits(mealieApi: TrackedMealieHttpClient, names: string[]) {
  return createNamedItems(names, (name) => mealieApi.createUnit({ name }));
}
