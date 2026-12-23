import { expect, test, type Locator, type Page } from '@playwright/test';

import { BasePage } from './base.page';
import { RecipeEditPage } from './recipe-edit';

interface RecipeViewIngredient {
  amount: string;
  unit?: string;
  name: string;
  note?: string;
}

interface RecipeViewInstruction {
  text: string;
  time?: string;
}

export interface RecipeViewExpected {
  name: string;
  description: string;
  servings: string;
  prepTime: string;
  cookTime: string;
  totalTime: string;
  ingredients: RecipeViewIngredient[];
  instructions: RecipeViewInstruction[];
}

export class RecipePage extends BasePage {
  private readonly main: Locator;
  private readonly recipeName: Locator;
  private readonly description: Locator;
  private readonly editButton: Locator;
  private readonly lastMadeButton: Locator;
  private readonly servings: Locator;
  private readonly prepTime: Locator;
  private readonly cookTime: Locator;
  private readonly totalTime: Locator;
  private readonly ingredients: Locator;
  private readonly instructions: Locator;

  constructor(page: Page) {
    super(page);

    this.main = this.page.getByRole('main');
    this.recipeName = this.main.locator('.v-card-title.text-h5');
    const recipeHeader = this.recipeName.locator('..').locator('..');
    // The description has no label, so use its container.
    this.description = recipeHeader.locator('div.my-3');
    // The icon-only button has no accessible name, and its Edit description is not reliably available.
    this.editButton = this.main.locator('.custom-btn-group > div > button[aria-describedby]');
    this.lastMadeButton = this.main.getByRole('button', { name: /Last Made/ });
    this.prepTime = recipeHeader.getByRole('paragraph').filter({
      has: this.page.getByText('Prep Time', { exact: true }),
    });
    this.cookTime = recipeHeader.getByRole('paragraph').filter({
      has: this.page.getByText('Cook Time', { exact: true }),
    });
    this.totalTime = recipeHeader.getByRole('paragraph').filter({
      has: this.page.getByText('Total Time', { exact: true }),
    });

    // The recipe details container has no accessible name.
    const recipeDetails = this.main.locator('.v-card-text').filter({
      has: this.page.getByRole('heading', { name: 'Ingredients', exact: true }),
    });
    this.servings = recipeDetails.getByText(/^Serves\s/);
    // Ingredient text has no unique role.
    this.ingredients = recipeDetails.locator('.ingredient-item');
    // Instruction rows have no list role.
    this.instructions = recipeDetails
      .locator('section')
      .filter({ has: this.page.getByRole('heading', { name: 'Instructions', exact: true }) })
      .locator('.list-group-item');
  }

  async waitForIngredientCount(count: number): Promise<void> {
    await expect(this.ingredients).toHaveCount(count);
  }

  async expectEditAvailable(): Promise<void> {
    await expect(this.editButton).toBeVisible();
  }

  async expectEditUnavailable(): Promise<void> {
    await expect(this.editButton).toBeHidden();
  }

  async openEditor(): Promise<void> {
    // Late-loading metadata shifts the Edit button during the click.
    await expect(this.lastMadeButton).toBeVisible();
    await this.editButton.click();
    await RecipeEditPage.attach(this.page);
  }

  async expectDescription(description: string): Promise<void> {
    await expect(this.description).toHaveText(description, { useInnerText: true });
  }

  async expectRecipe(expected: RecipeViewExpected): Promise<void> {
    const initialErrorCount = test.info().errors.length;

    await Promise.all([
      expect.soft(this.recipeName, 'Recipe name visibility').toBeVisible(),
      expect.soft(this.description, 'Recipe description visibility').toBeVisible(),
      expect.soft(this.servings, 'Recipe servings visibility').toBeVisible(),
      expect.soft(this.prepTime, 'Recipe prep time visibility').toBeVisible(),
      expect.soft(this.cookTime, 'Recipe cook time visibility').toBeVisible(),
      expect.soft(this.totalTime, 'Recipe total time visibility').toBeVisible(),
      ...expected.ingredients.map((_, index) =>
        expect.soft(this.ingredients.nth(index), `Recipe ingredient ${index + 1} visibility`).toBeVisible()
      ),
      ...expected.instructions.map((_, index) =>
        expect.soft(this.instructions.nth(index), `Recipe instruction ${index + 1} visibility`).toBeVisible()
      ),
      expect.soft(this.recipeName, 'Recipe name').toHaveText(expected.name, { useInnerText: true }),
      expect.soft(this.description, 'Recipe description').toHaveText(expected.description, {
        useInnerText: true,
      }),
      expect.soft(this.servings, 'Recipe servings').toHaveText(expected.servings, { useInnerText: true }),
      expect.soft(this.prepTime, 'Recipe prep time').toHaveText(`Prep Time ${expected.prepTime}`, {
        useInnerText: true,
      }),
      expect.soft(this.cookTime, 'Recipe cook time').toHaveText(`Cook Time ${expected.cookTime}`, {
        useInnerText: true,
      }),
      expect.soft(this.totalTime, 'Recipe total time').toHaveText(`Total Time ${expected.totalTime}`, {
        useInnerText: true,
      }),
      expect.soft(this.ingredients, 'Recipe ingredients').toHaveText(
        expected.ingredients.map(({ amount, unit, name, note }) =>
          [amount, unit, name, note].filter(Boolean).join(' ')
        ),
        { useInnerText: true },
      ),
      expect.soft(this.instructions, 'Recipe instructions').toHaveText(
        expected.instructions.map(({ text, time }, index) =>
          [`Step: ${index + 1}`, time, text].filter(Boolean).join(' ')
        ),
        { useInnerText: true },
      ),
    ]);

    expect(test.info().errors.length - initialErrorCount, 'Recipe validation failed').toBe(0);
  }
}
