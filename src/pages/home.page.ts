import type { Locator, Page } from '@playwright/test';

import { BasePage } from './base.page';

export class HomePage extends BasePage {
  private readonly homeText: Locator;
  private readonly homePageUrl: string;

  constructor(page: Page) {
    super(page);
    this.homeText = this.page.getByRole('main').getByText('Recipes', { exact: true });
    this.homePageUrl = '/g/home';
  }

  static async attach(page: Page): Promise<HomePage> {
    const instance = new HomePage(page);
    await instance.waitForPageReady(instance.homePageUrl, instance.homeText);
    return instance;
  }
}
