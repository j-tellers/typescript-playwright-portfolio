import { expect, type Locator, type Page } from '@playwright/test';

export class BasePage {
  constructor(protected readonly page: Page) {}

  protected async waitForPageReady(
    url: string | RegExp | ((url: URL) => boolean),
    readyLocator: Locator,
  ): Promise<void> {
    await expect(this.page).toHaveURL(url);
    await expect(readyLocator).toBeVisible();
  }
}
