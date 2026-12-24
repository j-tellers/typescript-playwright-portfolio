import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/auth.fixture';
import { MealieHttpClient } from '../../src/api/clients/mealie-api-client';
import { userResponseSchema, type UserCreateRequest } from '../../src/api/schemas/authentication';
import { recipeResponseSchema } from '../../src/api/schemas/recipes';
import { RecipeEditPage } from '../../src/pages/recipe-edit';
import { RecipePage } from '../../src/pages/recipe.page';
import { createRecipes } from '../../src/test-support/recipe-helpers';
import { createRegisteredUser } from '../../src/test-support/user-helpers';

/*
Two-user recipe workflow:
- Create a locked, administrator-owned recipe and a separate member account.
- Verify the locked recipe's edit action is available only to the owner.
- Unlock the recipe as the owner, then save an edit as the member.
- Reload both pages to verify the member's change persisted.
*/
test('restricts locked recipe editing to the owner, then allows member edits after unlock', async ({ authenticatedPage: adminPage, browser, mealieApi, mealieBaseUrl }) => {
  // The API fixture tracks this test's member and recipe for cleanup.
  const memberCredentials: UserCreateRequest = {
    email: `user-${randomUUID()}@example.com`,
    username: `user-${randomUUID()}`,
    password: 'Password123!',
    fullName: 'Test User',
    passwordConfirm: 'Password123!',
    seedData: false,
  };
  const member = await createRegisteredUser(mealieApi, memberCredentials);

  const originalDescription = 'Original owner description';
  const memberDescription = 'Updated member description';
  const [createdRecipe] = await createRecipes(mealieApi, {
    name: 'Two-user recipe',
    data: { description: originalDescription },
  });

  const identitySchema = userResponseSchema.pick({
    id: true,
    admin: true,
    group: true,
    groupSlug: true,
    household: true,
  });

  const owner = identitySchema.parse((await mealieApi.getCurrentUser()).body);
  const recipe = recipeResponseSchema.pick({
    userId: true,
    slug: true,
    settings: true,
  }).parse((await mealieApi.getRecipe(createdRecipe.id)).body);
  expect(recipe.userId).toBe(owner.id);

  // Preserve the recipe's other settings when locking it for the initial state.
  const lockResponse = await mealieApi.patchRecipe(createdRecipe.id, {
    settings: { ...recipe.settings, locked: true },
  });
  expect(lockResponse.status).toBe(200);
  expect(recipeResponseSchema.pick({ settings: true }).parse(lockResponse.body).settings.locked).toBe(true);

  // The separate member context isolates its session and is closed even if the workflow fails.
  const memberContext = await browser.newContext({ baseURL: mealieBaseUrl });

  try {
    const memberPage = await memberContext.newPage();

    // Login through the member context so its cookies remain separate from the owner's.
    const memberApi = new MealieHttpClient(memberPage.request, mealieBaseUrl);
    await memberApi.login(memberCredentials);

    const memberIdentity = identitySchema.parse((await memberApi.getCurrentUser()).body);
    expect(memberIdentity.id).toBe(member.id);
    expect(memberIdentity.id).not.toBe(owner.id);
    expect(memberIdentity.admin).toBe(false);
    expect(memberIdentity.group).toBe(owner.group);
    expect(memberIdentity.household).toBe(owner.household);

    const recipeUrl = `/g/${encodeURIComponent(owner.groupSlug)}/r/${encodeURIComponent(recipe.slug)}`;
    const adminRecipePage = new RecipePage(adminPage);
    const adminRecipeEditor = new RecipeEditPage(adminPage);
    const memberRecipePage = new RecipePage(memberPage);
    const memberRecipeEditor = new RecipeEditPage(memberPage);

    // Compare the two users' UI access to the same locked recipe.
    await adminPage.goto(recipeUrl);
    await memberPage.goto(recipeUrl);
    await adminRecipePage.expectDescription(originalDescription);
    await memberRecipePage.expectDescription(originalDescription);
    await adminRecipePage.expectEditAvailable();
    await memberRecipePage.expectEditUnavailable();

    // Admin unlocks the recipe so the member can edit it.
    await adminRecipePage.openEditor();
    await adminRecipeEditor.unlockRecipe();
    await adminRecipeEditor.clickSaveRecipeButton();
    await adminRecipePage.expectDescription(originalDescription);

    // Reload to pick up the owner's saved permission change.
    await memberPage.reload();
    await memberRecipePage.expectEditAvailable();
    await memberRecipePage.openEditor();
    await memberRecipeEditor.setDescription(memberDescription);

    // Verify the member's real save is visible in both sessions after reload.
    await memberRecipeEditor.clickSaveRecipeButton();
    await memberRecipePage.expectDescription(memberDescription);

    await adminPage.reload();
    await memberPage.reload();
    await adminRecipePage.expectDescription(memberDescription);
    await memberRecipePage.expectDescription(memberDescription);
  } finally {
    await memberContext.close();
  }
});
