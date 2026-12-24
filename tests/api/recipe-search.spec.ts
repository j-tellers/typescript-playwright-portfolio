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
    if (typeof data.next !== 'string') {
      throw new Error('Expected a next-page guide');
    }
    const nextGuide = new URL(data.next, baseURL);
    expect(nextGuide.searchParams.get('page')).toBe(expectedNextPage.toString());
  } else {
    expect(data.next).toBeNull();
  }

  if (expectedPreviousPage !== null) {
    if (typeof data.previous !== 'string') {
      throw new Error('Expected a previous-page guide');
    }
    const previousGuide = new URL(data.previous, baseURL);
    expect(previousGuide.searchParams.get('page')).toBe(expectedPreviousPage.toString());
  } else {
    expect(data.previous).toBeNull();
  }
}

// Checks a uniquely scoped, ordered recipe collection across all three pages,
// including pagination guides, the complete result set, and exclusion of a control.
test('returns matching recipes across ordered pages and excludes non-matches', async ({ mealieApi, baseURL }) => {
  const returnedRecipes: Array<[string, string, string]> = [];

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

  // Verify the first page contains the first two matches and points to page two.
  const firstSearchResponse = await mealieApi.getRecipes(firstSearch);
  expect(firstSearchResponse.status).toBe(200);
  expect(firstSearchResponse.headers['content-type']).toContain('application/json');
  const firstSearchData = recipePaginationResponseSchema.parse(firstSearchResponse.body);
  expect(firstSearchData).toMatchObject({
    page: 1,
    per_page: 2,
    total: 5,
    total_pages: 3,
    items: [
      { name: createdRecipes[0].name },
      { name: createdRecipes[1].name },
    ],
  });
  expect(firstSearchData.items).toHaveLength(2);

  checkPaginationLinks(firstSearchData, baseURL, 2, null);

  for (const result of firstSearchData.items) {
    returnedRecipes.push([result.name, result.id, result.slug]);
  }

  // Verify the middle page contains the next two matches and links to pages one and three.
  const secondSearchResponse = await mealieApi.getRecipes(secondSearch);
  expect(secondSearchResponse.status).toBe(200);
  expect(secondSearchResponse.headers['content-type']).toContain('application/json');
  const secondSearchData = recipePaginationResponseSchema.parse(secondSearchResponse.body);
  expect(secondSearchData).toMatchObject({
    page: 2,
    per_page: 2,
    total: 5,
    total_pages: 3,
    items: [
      { name: createdRecipes[2].name },
      { name: createdRecipes[3].name },
    ],
  });
  expect(secondSearchData.items).toHaveLength(2);

  checkPaginationLinks(secondSearchData, baseURL, 3, 1);

  for (const result of secondSearchData.items) {
    returnedRecipes.push([result.name, result.id, result.slug]);
  }

  // Verify the final page contains the last match and has no next page.
  const thirdSearchResponse = await mealieApi.getRecipes(thirdSearch);
  expect(thirdSearchResponse.status).toBe(200);
  expect(thirdSearchResponse.headers['content-type']).toContain('application/json');
  const thirdSearchData = recipePaginationResponseSchema.parse(thirdSearchResponse.body);
  expect(thirdSearchData).toMatchObject({
    page: 3,
    per_page: 2,
    total: 5,
    total_pages: 3,
    items: [
      { name: createdRecipes[4].name },
    ],
  });
  expect(thirdSearchData.items).toHaveLength(1);

  checkPaginationLinks(thirdSearchData, baseURL, null, 2);

  for (const result of thirdSearchData.items) {
    returnedRecipes.push([result.name, result.id, result.slug]);
  }

  // Compare all pages against the created matches, excluding the control, and
  // ensure no recipe ID appears more than once.
  expect(returnedRecipes).toHaveLength(5);
  expect(new Set(returnedRecipes.map(recipe => recipe[1])).size).toBe(returnedRecipes.length);
  expect(returnedRecipes).toEqual(
    createdRecipes.slice(0, 5).map(recipe => [recipe.name, recipe.id, recipe.slug]),
  );
});