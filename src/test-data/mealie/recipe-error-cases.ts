export type ValidationErrorExpectation = {
  type: string;
  loc: (string | number)[];
  ctx?: { ge?: number; le?: number };
};

export type RecipePatchErrorCase = {
  name: string;
  body: unknown;
  expectedStatus: number;
  expectedContentType: string;
  expectedErrors: ValidationErrorExpectation[];
};

type RecipePostErrorExpectation =
  | { kind: 'validation'; errors: ValidationErrorExpectation[] }
  | { kind: 'application' };

export type RecipePostErrorCase = {
  name: string;
  body: unknown;
  expectedStatus: number;
  expectedContentType: string;
  expectedError: RecipePostErrorExpectation;
};

export const recipePatchErrorCases: RecipePatchErrorCase[] = [
  {
    name: 'with missing instruction text',
    body: { recipeInstructions: [{}] },
    expectedStatus: 422,
    expectedContentType: 'application/json',
    expectedErrors: [{
      type: 'missing',
      loc: ['body', 'recipeInstructions', 0, 'text'],
    }],
  },
  {
    name: 'when instructions are supplied as a string',
    body: { recipeInstructions: 'not-an-array' },
    expectedStatus: 422,
    expectedContentType: 'application/json',
    expectedErrors: [{
      type: 'list_type',
      loc: ['body', 'recipeInstructions'],
    }],
  },
  {
    name: 'when instruction duration is supplied as a string',
    body: { recipeInstructions: [{ text: 'Candidate', durationSeconds: '2' }] },
    expectedStatus: 422,
    expectedContentType: 'application/json',
    expectedErrors: [{
      type: 'int_type',
      loc: ['body', 'recipeInstructions', 0, 'durationSeconds'],
    }],
  },
  {
    name: 'with a valid description and missing instruction text',
    body: {
      description: 'Must not persist',
      recipeInstructions: [{}],
    },
    expectedStatus: 422,
    expectedContentType: 'application/json',
    expectedErrors: [{
      type: 'missing',
      loc: ['body', 'recipeInstructions', 0, 'text'],
    }],
  },
  {
    name: 'with null instruction text and excessive duration',
    body: { recipeInstructions: [{ text: null, durationSeconds: 2147483648 }] },
    expectedStatus: 422,
    expectedContentType: 'application/json',
    expectedErrors: [
      {
        type: 'string_type',
        loc: ['body', 'recipeInstructions', 0, 'text'],
      },
      {
        type: 'less_than_equal',
        loc: ['body', 'recipeInstructions', 0, 'durationSeconds'],
        ctx: { le: 2147483647 },
      },
    ],
  },
];


export const recipePostErrorCases: RecipePostErrorCase[] = [
  {
    name: 'without a name',
    body: {},
    expectedStatus: 422,
    expectedContentType: 'application/json',
    expectedError: {
      kind: 'validation',
      errors: [{
        type: 'missing',
        loc: ['body', 'name'],
      }],
    },
  },
  {
    name: 'with a numeric name',
    body: { name: 123 },
    expectedStatus: 422,
    expectedContentType: 'application/json',
    expectedError: {
      kind: 'validation',
      errors: [{
        type: 'string_type',
        loc: ['body', 'name'],
      }],
    },
  },
  {
    name: 'with a punctuation-only name',
    body: { name: '!!!' },
    expectedStatus: 400,
    expectedContentType: 'application/json',
    expectedError: { kind: 'application' },
  },
];