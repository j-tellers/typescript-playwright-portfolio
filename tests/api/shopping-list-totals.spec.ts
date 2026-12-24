import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/auth.fixture';
import { foodResponseSchema } from '../../src/api/schemas/foods';
import { recipeResponseSchema, unitResponseSchema } from '../../src/api/schemas/recipes';
import { shoppingListResponseSchema } from '../../src/api/schemas/shopping-lists';
import { shoppingListTotalCases } from '../../src/test-data/mealie/shopping-list-total-cases';

// Each case checks the shopping total for one food across two recipe sections.
// The fixture tracks each case's resources for cleanup, including after an assertion failure.
test.describe('Shopping list recipe ingredient totals', () => {
  for (const shoppingCase of shoppingListTotalCases) {
    test(shoppingCase.name, async ({ mealieApi }) => {
      const uniqueName = randomUUID();
      const foodResponse = await mealieApi.createFood({ name: `Shopping food ${uniqueName}` });
      expect(foodResponse.status).toBe(201);
      const food = foodResponseSchema.parse(foodResponse.body);

      // Define both units against the same standard so one pint is equivalent to two cups.
      const cupResponse = await mealieApi.createUnit({
        name: `Shopping cup ${uniqueName}`,
        standardQuantity: 1,
        standardUnit: 'cup',
      });
      expect(cupResponse.status).toBe(201);
      const cup = unitResponseSchema.parse(cupResponse.body);
      expect(cup).toMatchObject({ standardQuantity: 1, standardUnit: 'cup' });

      const pintResponse = await mealieApi.createUnit({
        name: `Shopping pint ${uniqueName}`,
        standardQuantity: 2,
        standardUnit: 'cup',
      });
      expect(pintResponse.status).toBe(201);
      const pint = unitResponseSchema.parse(pintResponse.body);
      expect(pint).toMatchObject({ standardQuantity: 2, standardUnit: 'cup' });

      const createResponse = await mealieApi.createRecipe({ name: `Shopping recipe ${uniqueName}` });
      expect(createResponse.status).toBe(201);
      expect(typeof createResponse.body).toBe('string');
      if (typeof createResponse.body !== 'string') {
        throw new Error('Recipe creation did not return a slug.');
      }

      const recipeId = mealieApi.getCreatedRecipeId(createResponse.body);
      const units = { cup, pint };
      expect(shoppingCase.ingredients).toHaveLength(2);
      const sectionNames = ['Main', 'Sauce'];
      const recipeIngredients = shoppingCase.ingredients.flatMap((ingredient, index) => [
        { title: sectionNames[index], quantity: 0 },
        { quantity: ingredient.quantity, unit: units[ingredient.unit], food },
      ]);

      const patchResponse = await mealieApi.patchRecipe(recipeId, { recipeIngredient: recipeIngredients });
      expect(patchResponse.status).toBe(200);
      expect(patchResponse.headers['content-type']).toContain('application/json');
      expect(recipeResponseSchema.parse(patchResponse.body).id).toBe(recipeId);

      const recipeResponse = await mealieApi.getRecipe(recipeId);
      expect(recipeResponse.status).toBe(200);
      expect(recipeResponse.headers['content-type']).toContain('application/json');
      const recipe = recipeResponseSchema.parse(recipeResponse.body);
      expect(recipe.id).toBe(recipeId);

      // Confirm the saved sections, ingredient order, food, quantities, and units before adding them.
      expect(recipe.recipeIngredient).toHaveLength(4);
      for (const [index, ingredient] of shoppingCase.ingredients.entries()) {
        expect(recipe.recipeIngredient[index * 2]).toMatchObject({ title: sectionNames[index] });
        expect(recipe.recipeIngredient[index * 2 + 1]).toMatchObject({
          quantity: ingredient.quantity,
          food: { id: food.id },
          unit: { id: units[ingredient.unit].id },
        });
      }

      const listResponse = await mealieApi.createShoppingList({ name: `Shopping list ${uniqueName}` });
      expect(listResponse.status).toBe(201);
      const list = shoppingListResponseSchema.parse(listResponse.body);
      expect(list.listItems).toHaveLength(0);

      // Section headings are recipe entries, not shopping-list ingredients.
      const savedIngredients = recipe.recipeIngredient.filter((ingredient) => ingredient.food?.id === food.id);
      expect(savedIngredients).toHaveLength(2);

      const addResponse = await mealieApi.addRecipesToShoppingList(list.id, [{
        recipeId,
        recipeIncrementQuantity: 1,
        recipeIngredients: savedIngredients,
      }]);
      expect(addResponse.status).toBe(200);
      expect(addResponse.headers['content-type']).toContain('application/json');
      expect(shoppingListResponseSchema.parse(addResponse.body).id).toBe(list.id);

      const savedListResponse = await mealieApi.getShoppingList(list.id);
      expect(savedListResponse.status).toBe(200);
      expect(savedListResponse.headers['content-type']).toContain('application/json');
      const savedList = shoppingListResponseSchema.parse(savedListResponse.body);
      expect(savedList.id).toBe(list.id);
      expect(savedList.listItems).toHaveLength(1);
      expect(savedList.recipeReferences).toEqual(
        expect.arrayContaining([expect.objectContaining({ recipeId })]),
      );

      const [item] = savedList.listItems;
      expect(item.foodId).toBe(food.id);
      expect([cup.id, pint.id]).toContain(item.unitId);

      // Compare in cups regardless of which of the two units the shopping list returns.
      const quantityInCups = item.quantity * (item.unitId === cup.id ? 1 : 2);
      test.fail(shoppingCase.expectedFailure, 'Known mixed-unit shopping total defect in Mealie v3.33.0');
      expect(quantityInCups).toBe(shoppingCase.expectedCups);
    });
  }
});
