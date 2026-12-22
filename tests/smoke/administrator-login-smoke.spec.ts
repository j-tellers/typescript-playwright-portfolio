import { expect, test } from '../../src/fixtures/auth.fixture';
import { LoginPage } from '../../src/pages/login.page';

test(
  'logs in as the administrator and reaches the home page',
  async ({ page, mealieBaseUrl, mealieCredentials }) => {
    // Global setup verifies the administrator account; login() waits for the home page to be ready.
    await page.goto(mealieBaseUrl);

    const username = mealieCredentials.username;
    const password = mealieCredentials.password;

    const loginPage = new LoginPage(page);
    await expect.poll(() => loginPage.isLoginVisible()).toBe(true);

    await loginPage.login(username, password);
  },
);