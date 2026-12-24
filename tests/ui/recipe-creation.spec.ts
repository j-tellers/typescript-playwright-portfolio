import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/auth.fixture';
import { RecipeEditPage } from '../../src/pages/recipe-edit';
import { RecipeCreatePage } from '../../src/pages/recipe-create';
import { RecipePage, type RecipeViewExpected } from '../../src/pages/recipe.page';
import { SideNavigationPanel } from '../../src/pages/side-navigation-panel';
import { recipeCreationCases } from '../../src/test-data/mealie/recipe-creation-cases';
import { createFoods, createUnits } from '../../src/test-support/ingredient-helpers';
import { createAndTrackUiRecipe, expectSavedRecipeName } from '../../src/test-support/recipe-ui-helpers';

/*
Recipe creation workflow:
- Each dataset entry is a separately reported test with a unique recipe name, description, servings, times, ingredients, and instructions.
- Add each ingredient separately, then fill its quantity, food, unit, and optional note.
- Save and verify the immediately displayed recipe page, then navigate away and reopen to verify persisted values.
- Track each UI-created recipe when the editor opens; fixture teardown deletes tracked resources.
- A recipe created before the editor opens or tracking succeeds may require manual cleanup.
*/
test.describe('Recipe creation workflows', () => {
  for (const recipeCase of recipeCreationCases) {
    test(`${recipeCase.name}: creates and reopens a recipe`, async ({ authenticatedPage, mealieApi }) => {
      const foodLabels = [...new Set(recipeCase.ingredients.map(({ foodName }) => foodName))];
      const unitLabels = [...new Set(recipeCase.ingredients.map(({ unitName }) => unitName))];
      const createdFoods = await createFoods(mealieApi, foodLabels);
      const createdUnits = await createUnits(mealieApi, unitLabels);
      const foodNames = new Map(foodLabels.map((label, index) => [label, createdFoods[index].name]));
      const unitNames = new Map(unitLabels.map((label, index) => [label, createdUnits[index].name]));
      const ingredients = recipeCase.ingredients.map((ingredient) => {
        const foodName = foodNames.get(ingredient.foodName);
        const unitName = unitNames.get(ingredient.unitName);
        if (!foodName || !unitName) {
          throw new Error(
            `Missing API-created ingredient data for food "${ingredient.foodName}" or unit "${ingredient.unitName}".`,
          );
        }
        return { ...ingredient, foodName, unitName };
      });

      const navigation = new SideNavigationPanel(authenticatedPage);
      const recipeCreate = new RecipeCreatePage(authenticatedPage);
      const recipeEditor = new RecipeEditPage(authenticatedPage);
      const recipePage = new RecipePage(authenticatedPage);
      const recipeName = `${recipeCase.name} ${randomUUID()}`;
      const expected: RecipeViewExpected = {
        name: recipeName,
        description: recipeCase.description,
        servings: recipeCase.servingsDisplay,
        prepTime: recipeCase.prepTime.display,
        cookTime: recipeCase.cookTime.display,
        totalTime: recipeCase.totalTime.display,
        ingredients: ingredients.map(({ quantity, unitName, foodName, note }) => ({
          amount: quantity,
          unit: unitName,
          name: foodName,
          note,
        })),
        instructions: recipeCase.instructions.map(({ text, displayTime }) => ({
          text,
          time: displayTime,
        })),
      };

      const recipeId = await test.step('Create the recipe', async () => {
        await authenticatedPage.goto('/g/home');
        await navigation.createNewManualRecipe();
        await recipeCreate.enterRecipeName(recipeName);
        return createAndTrackUiRecipe(authenticatedPage, recipeCreate, mealieApi);
      });

      await test.step('Enter recipe details', async () => {
        await recipeEditor.setServings(recipeCase.servings);
        await recipeEditor.setPrepTimeHour(recipeCase.prepTime.hours);
        await recipeEditor.setPrepTimeMinute(recipeCase.prepTime.minutes);
        await recipeEditor.setCookTimeHour(recipeCase.cookTime.hours);
        await recipeEditor.setCookTimeMinute(recipeCase.cookTime.minutes);
        await recipeEditor.setTotalTimeHour(recipeCase.totalTime.hours);
        await recipeEditor.setTotalTimeMinute(recipeCase.totalTime.minutes);
        await recipeEditor.setDescription(recipeCase.description);

        for (const ingredient of ingredients) {
          await recipeEditor.addIngredient(ingredient);
        }

        for (const instruction of recipeCase.instructions) {
          await recipeEditor.addInstruction(instruction);
        }
      });

      await test.step('Save and verify the recipe', async () => {
        await recipeEditor.clickSaveRecipeButton();
        await recipePage.waitForIngredientCount(recipeCase.ingredients.length);
        await expectSavedRecipeName(mealieApi, recipeId, recipeName);
        await recipePage.expectRecipe(expected);
      });
      await test.step('Reopen and verify persisted values', async () => {
        const recipeUrl = new URL(authenticatedPage.url());
        recipeUrl.searchParams.delete('edit');
        await authenticatedPage.goto(recipeUrl.toString());
        await recipePage.expectRecipe(expected);
      });
    });
  }

  test('requires a recipe name to create or save a recipe', async ({ authenticatedPage, mealieApi }) => {
    const navigation = new SideNavigationPanel(authenticatedPage);
    const recipeCreate = new RecipeCreatePage(authenticatedPage);
    const recipeEditor = new RecipeEditPage(authenticatedPage);
    const recipeName = `Empty name validation ${randomUUID()}`;

    await authenticatedPage.goto('/g/home');
    await navigation.createNewManualRecipe();
    await recipeCreate.expectRecipeNameEmpty();
    await recipeCreate.expectNoRequiredNameMessage();
    await recipeCreate.expectCreateButtonDisabled();
    // Name validation updates when the field loses focus.
    await recipeCreate.focusRecipeNameField();
    await recipeCreate.blurRecipeNameField();
    await recipeCreate.expectRequiredNameMessage();

    await recipeCreate.enterRecipeName(recipeName);
    await recipeCreate.blurRecipeNameField();
    await recipeCreate.expectNoRequiredNameMessage();
    await recipeCreate.expectCreateButtonEnabled();
    const recipeId = await createAndTrackUiRecipe(authenticatedPage, recipeCreate, mealieApi);

    await recipeEditor.clearRecipeName();
    await authenticatedPage.keyboard.press('Tab');
    await recipeEditor.expectRequiredNameMessage();
    await recipeEditor.expectRecipeNameErrorState();
    await recipeEditor.clickSaveRecipeButton();
    await recipeEditor.expectMissingRecipeNameMessage();
    await recipeEditor.expectRecipeName('');

    await expectSavedRecipeName(mealieApi, recipeId, recipeName);
  });

  test('rejects a duplicate recipe rename and preserves both recipes', async ({ authenticatedPage, mealieApi }) => {
    const navigation = new SideNavigationPanel(authenticatedPage);
    const recipeCreate = new RecipeCreatePage(authenticatedPage);
    const recipeEditor = new RecipeEditPage(authenticatedPage);
    const recipeName = `Duplicate name validation ${randomUUID()}`;

    const original = await mealieApi.createRecipe({ name: recipeName });
    expect(original.status).toBe(201);
    if (typeof original.body !== 'string' || !original.body) {
      throw new Error('Recipe creation did not return a valid slug.');
    }
    const originalId = mealieApi.getCreatedRecipeId(original.body);

    await authenticatedPage.goto('/g/home');
    await navigation.createNewManualRecipe();
    await recipeCreate.enterRecipeName(recipeName);
    const duplicateId = await createAndTrackUiRecipe(authenticatedPage, recipeCreate, mealieApi);

    // Mealie creates a suffixed recipe before the duplicate rename is attempted.
    await recipeEditor.expectRecipeName(`${recipeName} (1)`);
    await recipeEditor.setRecipeName(recipeName);
    await recipeEditor.clickSaveRecipeButton();
    await recipeEditor.expectDuplicateRecipeMessage();
    await recipeEditor.expectRecipeName(recipeName);

    await expectSavedRecipeName(mealieApi, originalId, recipeName);
    await expectSavedRecipeName(mealieApi, duplicateId, `${recipeName} (1)`);
  });
});