import { expect, type Locator, type Page } from '@playwright/test';

import { BasePage } from './base.page';

export class RecipeEditPage extends BasePage {
  private readonly recipeNameInput: Locator;
  private readonly servingsInput: Locator;
  private readonly cookTimeInputHour: Locator;
  private readonly prepTimeInputHour: Locator;
  private readonly totalTimeInputHour: Locator;
  private readonly cookTimeInputMinute: Locator;
  private readonly prepTimeInputMinute: Locator;
  private readonly totalTimeInputMinute: Locator;
  private readonly descriptionInput: Locator;
  private readonly settingsButton: Locator;
  private readonly lockedCheckbox: Locator;
  private readonly addIngredientButton: Locator;
  private readonly ingredientRows: Locator;
  private readonly addInstructionButton: Locator;
  private readonly saveRecipeButton: Locator;
  private readonly requiredNameInput: Locator;
  private readonly requiredNameMessage: Locator;
  private readonly recipeNameField: Locator;
  private readonly duplicateRecipeMessage: Locator;
  private readonly missingRecipeNameMessage: Locator;
  private readonly instructionsForm: Locator;
  private readonly instructionRows: Locator;

  static async attach(page: Page): Promise<RecipeEditPage> {
    const instance = new RecipeEditPage(page);
    await instance.waitForPageReady(
      (url) => /^\/g\/[^/]+\/r\/[^/]+$/.test(url.pathname),
      instance.recipeNameInput,
    );
    return instance;
  }

  constructor(page: Page) {
    super(page);
    this.recipeNameInput = this.page.getByRole('textbox', { name: 'Recipe Name' });
    this.servingsInput = this.page.getByRole('textbox', { name: 'Servings' });
    this.cookTimeInputHour = this.timeInput('Cook Time', 'hr');
    this.prepTimeInputHour = this.timeInput('Prep Time', 'hr');
    this.totalTimeInputHour = this.timeInput('Total Time', 'hr');
    this.cookTimeInputMinute = this.timeInput('Cook Time', 'min');
    this.prepTimeInputMinute = this.timeInput('Prep Time', 'min');
    this.totalTimeInputMinute = this.timeInput('Total Time', 'min');
    this.descriptionInput = this.page.getByRole('textbox', { name: 'Description' });
    this.settingsButton = this.page.getByRole('button', { name: 'Settings' });
    this.lockedCheckbox = this.page.getByRole('checkbox', { name: 'Locked' });

    const ingredientsSection = this.page
      .getByRole('heading', { name: 'Ingredients', exact: true })
      .locator('..')
      .locator('..');
    this.addIngredientButton = ingredientsSection.getByRole('button', { name: 'Add', exact: true });
    // Ingredient rows don't have labels, so use their layout classes.
    this.ingredientRows = ingredientsSection.locator('div.d-flex.pt-2.align-center');

    // The form has no accessible name, so use its heading.
    this.instructionsForm = this.page.locator('form').filter({
      has: this.page.getByRole('heading', { name: 'Instructions', exact: true }),
    });
    // Instruction rows have no list role.
    this.instructionRows = this.instructionsForm.locator('.list-group-item');
    // The Add button is next to the form, not inside it.
    this.addInstructionButton = this.instructionsForm
      .locator('+ div')
      .getByRole('button', { name: 'Add', exact: true });
    this.saveRecipeButton = this.page.getByRole('button', { name: 'Save', exact: true });
    this.requiredNameInput = this.page.getByRole('textbox', {
      name: 'Recipe Name',
      description: 'This Field is Required',
    });
    const recipeNameContainer = this.page
      .locator('.v-input')
      .filter({ has: this.recipeNameInput });
    // The error styling is on the field, not the input.
    this.recipeNameField = recipeNameContainer.locator('.v-field');
    this.requiredNameMessage = recipeNameContainer
      .getByRole('alert')
      .getByText('This Field is Required', { exact: true });
    this.duplicateRecipeMessage = this.page.getByRole('status').filter({
      hasText: 'Recipe already exists',
    });
    this.missingRecipeNameMessage = this.page.getByRole('status').filter({
      hasText: 'Recipe name is required.',
    });
  }

  private timeInput(
    label: 'Cook Time' | 'Prep Time' | 'Total Time',
    unit: 'hr' | 'min',
  ): Locator {
    // Time inputs have no labels, so use the visible time and unit text.
    return this.page
      .getByText(label, { exact: true })
      .locator('..')
      .locator('.time-input')
      .filter({ hasText: unit })
      .getByRole('textbox');
  }

  async setRecipeName(name: string): Promise<void> {
    await this.recipeNameInput.fill(name);
  }

  async clearRecipeName(): Promise<void> {
    await this.recipeNameInput.clear();
  }

  async expectRecipeName(name: string): Promise<void> {
    await expect(this.recipeNameInput).toHaveValue(name);
  }

  async expectRecipeNameErrorState(): Promise<void> {
    await expect(this.recipeNameField).toHaveClass(/(?:^|\s)v-field--error(?:\s|$)/);
  }

  async expectRequiredNameMessage(): Promise<void> {
    await expect(this.requiredNameInput).toBeVisible();
    await expect(this.requiredNameMessage).toBeVisible();
  }

  async expectDuplicateRecipeMessage(): Promise<void> {
    await expect(this.duplicateRecipeMessage).toBeVisible();
  }

  async expectMissingRecipeNameMessage(): Promise<void> {
    await expect(this.missingRecipeNameMessage).toBeVisible();
  }

  async setServings(servings: number): Promise<void> {
    await this.servingsInput.fill(String(servings));
  }

  async setCookTimeHour(hour: number): Promise<void> {
    await this.cookTimeInputHour.fill(String(hour));
  }

  async setCookTimeMinute(minute: number): Promise<void> {
    await this.cookTimeInputMinute.fill(String(minute));
  }

  async setPrepTimeHour(hour: number): Promise<void> {
    await this.prepTimeInputHour.fill(String(hour));
  }

  async setPrepTimeMinute(minute: number): Promise<void> {
    await this.prepTimeInputMinute.fill(String(minute));
  }

  async setTotalTimeHour(hour: number): Promise<void> {
    await this.totalTimeInputHour.fill(String(hour));
  }

  async setTotalTimeMinute(minute: number): Promise<void> {
    await this.totalTimeInputMinute.fill(String(minute));
  }

  async setDescription(description: string): Promise<void> {
    await this.descriptionInput.fill(description);
  }

  async unlockRecipe(): Promise<void> {
    await this.settingsButton.evaluate((element) => element.scrollIntoView({ block: 'center' }));
    await this.settingsButton.click();
    await expect(this.lockedCheckbox).toBeChecked();
    // A pointer click makes Firefox scroll mid-animation, which closes the menu; the keyboard does not.
    await this.lockedCheckbox.press('Space');
    await expect(this.lockedCheckbox).not.toBeChecked();
  }

  private async addIngredientRow(): Promise<Locator> {
    const rowCount = await this.ingredientRows.count();
    await this.addIngredientButton.click();
    await expect(this.ingredientRows).toHaveCount(rowCount + 1);
    return this.ingredientRows.nth(rowCount);
  }

  private async setIngredientQuantity(row: Locator, quantity: string): Promise<void> {
    await row.getByPlaceholder('Quantity', { exact: true }).fill(quantity);
  }

  private async selectIngredientDropdownOption(
    row: Locator,
    dropdown: Locator,
    value: string,
  ): Promise<void> {
    await dropdown.click();
    await dropdown.fill(value);
    const option = this.page.getByRole('option', { name: value, exact: true });
    await expect(option).toBeVisible();
    await dropdown.press('Enter');
    await expect(row.getByText(value, { exact: true })).toBeVisible();
  }

  private async selectIngredientUnit(row: Locator, unitName: string): Promise<void> {
    await this.selectIngredientDropdownOption(
      row,
      row.getByPlaceholder('Choose Unit', { exact: true }),
      unitName,
    );
  }

  private async selectIngredientFood(row: Locator, foodName: string): Promise<void> {
    await this.selectIngredientDropdownOption(
      row,
      row.getByPlaceholder('Choose Food', { exact: true }),
      foodName,
    );
  }

  private async setIngredientNote(row: Locator, note: string): Promise<void> {
    await row.getByPlaceholder('Notes', { exact: true }).fill(note);
  }

  async addIngredient(ingredient: {
    quantity: string;
    unitName: string;
    foodName: string;
    note?: string;
  }): Promise<void> {
    const row = await this.addIngredientRow();
    await this.setIngredientQuantity(row, ingredient.quantity);
    await this.selectIngredientUnit(row, ingredient.unitName);
    await this.selectIngredientFood(row, ingredient.foodName);
    if (ingredient.note) {
      await this.setIngredientNote(row, ingredient.note);
    }
  }

  private instructionStep(stepNumber: number): Locator {
    return this.instructionRows.filter({
      has: this.page.getByPlaceholder(`Step: ${stepNumber}`, { exact: true }),
    });
  }

  async addInstruction(instruction: { text: string; minutes: number }): Promise<void> {
    const rowCount = await this.instructionRows.count();
    await this.addInstructionButton.click();
    await expect(this.instructionRows).toHaveCount(rowCount + 1);

    const step = this.instructionStep(rowCount + 1);
    await step.locator('textarea').fill(instruction.text);
    await step.getByPlaceholder('Minutes', { exact: true }).fill(String(instruction.minutes));
  }

  async clickSaveRecipeButton(): Promise<void> {
    await this.saveRecipeButton.click();
  }
}
