import type { ValidationErrorExpectation } from './recipe-error-cases';

type RecipeDurationBoundaryCase = {
  name: string;
  durationSeconds: number;
} & (
  | { kind: 'accepted'; expectedStatus: number; expectedDuration: number | null }
  | { kind: 'rejected'; expectedStatus: number; expectedError: ValidationErrorExpectation }
);

export const recipeDurationBoundaryCases: RecipeDurationBoundaryCase[] = [
  // 2BVA
  {
    name: 'below lower boundary (-1 seconds)',
    durationSeconds: -1,
    kind: 'rejected',
    expectedStatus: 422,
    expectedError: {
      type: 'greater_than_equal',
      loc: ['body', 'recipeInstructions', 0, 'durationSeconds'],
      ctx: { ge: 1 },
    },
  },
  // The target accepts zero but normalizes it to null in the response and persisted recipe.
  {
    name: 'at lower boundary (0 seconds)',
    durationSeconds: 0,
    kind: 'accepted',
    expectedStatus: 200,
    expectedDuration: null,
  },
  // 3BVA
  {
    name: 'below maximum (2147483646 seconds)',
    durationSeconds: 2147483646,
    kind: 'accepted',
    expectedStatus: 200,
    expectedDuration: 2147483646,
  },
  {
    name: 'at maximum (2147483647 seconds)',
    durationSeconds: 2147483647,
    kind: 'accepted',
    expectedStatus: 200,
    expectedDuration: 2147483647,
  },
  {
    name: 'above maximum (2147483648 seconds)',
    durationSeconds: 2147483648,
    kind: 'rejected',
    expectedStatus: 422,
    expectedError: {
      type: 'less_than_equal',
      loc: ['body', 'recipeInstructions', 0, 'durationSeconds'],
      ctx: { le: 2147483647 },
    },
  },
];
