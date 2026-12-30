import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/auth.fixture';
import { createRecipes, type RecipeInput } from '../../src/test-support/recipe-helpers';
import {
  recipePaginationResponseSchema,
  type RecipeListParams,
  type RecipePaginationResponse,
} from '../../src/api/schemas/recipes';

function checkPaginationLinks(
  data: RecipePaginationResponse,
  baseURL: string | undefined,
  expectedNextPage: number | null,
  expectedPreviousPage: number | null,
) {
  // Resolve pagination links only to inspect their page numbers; do not follow them as requests.
  if (expectedNextPage !== null) {
    expect(data.next).not.toBeNull();
    const nextGuide = new URL(data.next!, baseURL);
    expect(nextGuide.searchParams.get('page')).toBe(expectedNextPage.toString());
  } else {
    expect(data.next).toBeNull();
  }

  if (expectedPreviousPage !== null) {
    expect(data.previous).not.toBeNull();
    const previousGuide = new URL(data.previous!, baseURL);
    expect(previousGuide.searchParams.get('page')).toBe(expectedPreviousPage.toString());
  } else {
    expect(data.previous).toBeNull();
  }
}

// Checks a uniquely scoped, ordered recipe collection across all three pages,
// including pagination guides, the complete result set, and exclusion of a control.
test('returns matching recipes across ordered pages and excludes non-matches', async ({ mealieApi, baseURL }) => {
  // Scope the filter to this test's recipes, even when other tests run in parallel.
  const searchMarker = `search-${randomUUID()}`;
  const firstSearch: RecipeListParams = {
    queryFilter: `name LIKE "${searchMarker}%"`,
    page: 1,
    perPage: 2,
    orderBy: 'name',
    orderDirection: 'asc',
  };
  const secondSearch = { ...firstSearch, page: 2 };
  const thirdSearch = { ...firstSearch, page: 3 };

  const recipePlans: RecipeInput[] = [
    { name: `${searchMarker}-alpha`, data: {} },
    { name: `${searchMarker}-bravo`, data: {} },
    { name: `${searchMarker}-charlie`, data: {} },
    { name: `${searchMarker}-delta`, data: {} },
    { name: `${searchMarker}-echo`, data: {} },
    { name: `control-${searchMarker}`, data: {} }, // Contains the marker but does not match the prefix.
  ];

  // Create owned recipes; the fixture tracks them for cleanup even if an assertion fails.
  const createdRecipes = await createRecipes(mealieApi, recipePlans);

  const returnedRecipes: Array<[string, string, string]> = [];
  const pages: Array<{
    params: RecipeListParams;
    createdRecipes: typeof createdRecipes;
    nextPage: number | null;
    previousPage: number | null;
  }> = [
    { params: firstSearch, createdRecipes: createdRecipes.slice(0, 2), nextPage: 2, previousPage: null },
    { params: secondSearch, createdRecipes: createdRecipes.slice(2, 4), nextPage: 3, previousPage: 1 },
    { params: thirdSearch, createdRecipes: createdRecipes.slice(4, 5), nextPage: null, previousPage: 2 },
  ];

  for (const page of pages) {
    const searchResponse = await mealieApi.getRecipes(page.params);
    expect(searchResponse.status).toBe(200);
    expect(searchResponse.headers['content-type']).toContain('application/json');
    const searchData = recipePaginationResponseSchema.parse(searchResponse.body);
    expect(searchData).toMatchObject({
      page: page.params.page,
      per_page: 2,
      total: 5,
      total_pages: 3,
      items: page.createdRecipes.map(recipe => ({ name: recipe.name })),
    });
    expect(searchData.items).toHaveLength(page.createdRecipes.length);

    checkPaginationLinks(searchData, baseURL, page.nextPage, page.previousPage);

    for (const result of searchData.items) {
      returnedRecipes.push([result.name, result.id, result.slug]);
    }
  }

  // Compare all pages against the created matches, excluding the control, and
  // ensure no recipe ID appears more than once.
  expect(returnedRecipes).toHaveLength(5);
  expect(new Set(returnedRecipes.map(recipe => recipe[1])).size).toBe(returnedRecipes.length);
  expect(returnedRecipes).toEqual(
    createdRecipes.slice(0, 5).map(recipe => [recipe.name, recipe.id, recipe.slug]),
  );
});