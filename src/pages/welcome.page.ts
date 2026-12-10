import type { Locator, Page } from '@playwright/test';

import { BasePage } from './base.page';

export class WelcomePage extends BasePage {
  private readonly welcomeText: Locator;
  private readonly welcomePageURL: string;

  constructor(page: Page) {
    super(page);
    this.welcomeText = this.page.getByText('Welcome to Mealie! Let\'s get started');
    this.welcomePageURL = '/admin/setup';
  }

  static async attach(page: Page): Promise<WelcomePage> {
    const instance = new WelcomePage(page);
    await instance.waitForPageReady(instance.welcomePageURL, instance.welcomeText);
    return instance;
  }
}
