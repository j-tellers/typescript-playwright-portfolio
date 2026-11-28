export type RecipePatchErrorCase = {
  name: string;
  body: unknown;
  expectedStatus: number;
  expectedContentType: string;
  expectedBody: {
    detail: {
      // Null skips comparison for these three fields.
      type: string | null;
      loc: (string | number)[] | null;
      msg: string | null;
      input: unknown;
      ctx?: { ge?: number; le?: number };
    }[];
  };
};

export type RecipePostErrorCase = {
  name: string;
  body: unknown;
  expectedStatus: number;
  expectedContentType: string;
  expectedBody: Record<string, unknown>;
};

export const recipePatchErrorCases: RecipePatchErrorCase[] = [
  {
    name: 'missing instruction text',
    body: { recipeInstructions: [{}] },
    expectedStatus: 422,
    expectedContentType: 'application/json',
    expectedBody: { detail: [{
      type: 'missing',
      loc: ['body', 'recipeInstructions', 0, 'text'],
      msg: 'Field required',
      input: {},
    }] },
  },
  {
    name: 'instructions supplied as a string',
    body: { recipeInstructions: 'not-an-array' },
    expectedStatus: 422,
    expectedContentType: 'application/json',
    expectedBody: { detail: [{
      type: 'list_type',
      loc: ['body', 'recipeInstructions'],
      msg: 'Input should be a valid list',
      input: 'not-an-array',
    }] },
  },
  {
    name: 'negative instruction duration',
    body: { recipeInstructions: [{ text: 'Candidate', durationSeconds: -1 }] },
    expectedStatus: 422,
    expectedContentType: 'application/json',
    expectedBody: { detail: [{
      type: 'greater_than_equal',
      loc: ['body', 'recipeInstructions', 0, 'durationSeconds'],
      msg: 'Input should be greater than or equal to 1',
      input: -1,
      ctx: { ge: 1 },
    }] },
  },
  {
    name: 'instruction duration above maximum',
    body: { recipeInstructions: [{ text: 'Candidate', durationSeconds: 2147483648 }] },
    expectedStatus: 422,
    expectedContentType: 'application/json',
    expectedBody: { detail: [{
      type: 'less_than_equal',
      loc: ['body', 'recipeInstructions', 0, 'durationSeconds'],
      msg: 'Input should be less than or equal to 2147483647',
      input: 2147483648,
      ctx: { le: 2147483647 },
    }] },
  },
  {
    name: 'instruction duration supplied as a string',
    body: { recipeInstructions: [{ text: 'Candidate', durationSeconds: '2' }] },
    expectedStatus: 422,
    expectedContentType: 'application/json',
    expectedBody: { detail: [{
      type: 'int_type',
      loc: ['body', 'recipeInstructions', 0, 'durationSeconds'],
      msg: 'Input should be a valid integer',
      input: '2',
    }] },
  },
  {
    name: 'valid description and missing instruction text',
    body: {
      description: 'Must not persist',
      recipeInstructions: [{}],
    },
    expectedStatus: 422,
    expectedContentType: 'application/json',
    expectedBody: { detail: [{
      type: 'missing',
      loc: ['body', 'recipeInstructions', 0, 'text'],
      msg: 'Field required',
      input: {},
    }] },
  },
  {
    name: 'null instruction text and excessive duration',
    body: { recipeInstructions: [{ text: null, durationSeconds: 2147483648 }] },
    expectedStatus: 422,
    expectedContentType: 'application/json',
    expectedBody: { detail: [
      {
        type: 'string_type',
        loc: ['body', 'recipeInstructions', 0, 'text'],
        msg: 'Input should be a valid string',
        input: null,
      },
      {
        type: 'less_than_equal',
        loc: ['body', 'recipeInstructions', 0, 'durationSeconds'],
        msg: 'Input should be less than or equal to 2147483647',
        input: 2147483648,
        ctx: { le: 2147483647 },
      },
    ] },
  },
];


export const recipePostErrorCases: RecipePostErrorCase[] = [
  {
    name: 'missing name',
    body: {},
    expectedStatus: 422,
    expectedContentType: 'application/json',
    expectedBody: {
      detail: [{
        type: 'missing',
        loc: ['body', 'name'],
        msg: 'Field required',
        input: {},
      }],
    },
  },
  {
    name: 'numeric name',
    body: { name: 123 },
    expectedStatus: 422,
    expectedContentType: 'application/json',
    expectedBody: {
      detail: [{
        type: 'string_type',
        loc: ['body', 'name'],
        msg: 'Input should be a valid string',
        input: 123,
      }],
    },
  },
  {
    name: 'punctuation-only name',
    body: { name: '!!!' },
    expectedStatus: 400,
    expectedContentType: 'application/json',
    expectedBody: {
      detail: {
        message: 'Unable to generate recipe slug',
        error: true,
        exception: null,
      },
    },
  },
];