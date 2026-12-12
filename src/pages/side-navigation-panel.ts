import type { Locator, Page } from '@playwright/test';

import { BasePage } from './base.page';

export class SideNavigationPanel extends BasePage {
  private readonly createRecipeButton: Locator;
  private readonly createManualRecipeOption: Locator;

  constructor(page: Page) {
    super(page);
    this.createRecipeButton = this.page.getByRole('button', { name: 'Create', exact: true });
    this.createManualRecipeOption = this.page.getByRole('link', { name: /Create a recipe/ });
  }

  async createNewManualRecipe(): Promise<void> {
    await this.createRecipeButton.click();
    await this.createManualRecipeOption.click();
  }
}