import { expect, type Locator, type Page } from '@playwright/test';

import { BasePage } from './base.page';

export class RecipeCreatePage extends BasePage {
  private readonly recipeNameField: Locator;
  private readonly requiredNameMessage: Locator;
  private readonly createRecipeButton: Locator;

  constructor(page: Page) {
    super(page);
    this.recipeNameField = this.page.getByRole('textbox', { name: 'Recipe Name' });
    this.requiredNameMessage = this.page
      .locator('.v-input')
      .filter({ has: this.recipeNameField })
      .getByRole('alert')
      .getByText('This Field is Required', { exact: true });
    this.createRecipeButton = this.page
      .getByRole('main')
      .getByRole('button', { name: 'Create', exact: true });
  }

  async enterRecipeName(name: string): Promise<void> {
    await this.recipeNameField.fill(name);
  }

  async focusRecipeNameField(): Promise<void> {
    await this.recipeNameField.focus();
  }

  async blurRecipeNameField(): Promise<void> {
    await this.recipeNameField.blur();
  }

  async expectRecipeNameEmpty(): Promise<void> {
    await expect(this.recipeNameField).toBeEmpty();
  }

  async expectRequiredNameMessage(): Promise<void> {
    await expect(this.recipeNameField).toHaveAccessibleDescription('This Field is Required');
    await expect(this.requiredNameMessage).toBeVisible();
  }

  async expectNoRequiredNameMessage(): Promise<void> {
    await expect(this.requiredNameMessage).toBeHidden();
  }

  async expectCreateButtonDisabled(): Promise<void> {
    await expect(this.createRecipeButton).toBeDisabled();
  }

  async expectCreateButtonEnabled(): Promise<void> {
    await expect(this.createRecipeButton).toBeEnabled();
  }

  async clickCreateRecipeButton(): Promise<void> {
    await this.createRecipeButton.click();
  }
}