import { expect, test } from '../../src/fixtures/fixtures';
import { LoginPage } from '../../src/pages/login.page';

test(
  'Administrator login reaches the home page',
  async ({ page, mealieBaseUrl, mealieCredentials }) => {
    // Global setup initializes this administrator; login() waits for the home page to load.
    await page.goto(mealieBaseUrl);

    const username = mealieCredentials.username;
    const password = mealieCredentials.password;

    const loginPage = new LoginPage(page);
    await expect.poll(() => loginPage.isLoginVisible()).toBe(true);

    await loginPage.login(username, password);
  },
);