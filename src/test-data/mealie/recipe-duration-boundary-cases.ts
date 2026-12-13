import type { ValidationErrorExpectation } from './recipe-error-cases';

type RecipeDurationBoundaryCase = {
  name: string;
  durationSeconds: number;
} & (
  | { kind: 'accepted'; expectedStatus: number; expectedDuration: number | null }
  | { kind: 'rejected'; expectedStatus: number; expectedError: ValidationErrorExpectation }
);

export const recipeDurationBoundaryCases: RecipeDurationBoundaryCase[] = [
  // Check the lower limit, including the target's zero normalization.
  {
    name: 'rejects a negative instruction duration (-1 seconds)',
    durationSeconds: -1,
    kind: 'rejected',
    expectedStatus: 422,
    expectedError: {
      type: 'greater_than_equal',
      loc: ['body', 'recipeInstructions', 0, 'durationSeconds'],
      ctx: { ge: 1 },
    },
  },
  {
    name: 'accepts a zero-second instruction duration and normalizes it to null',
    durationSeconds: 0,
    kind: 'accepted',
    expectedStatus: 200,
    expectedDuration: null,
  },
  {
    name: 'accepts the minimum positive instruction duration (1 second)',
    durationSeconds: 1,
    kind: 'accepted',
    expectedStatus: 200,
    expectedDuration: 1,
  },
  // Check the upper limit immediately below, at, and above the maximum.
  {
    name: 'accepts an instruction duration below the maximum (2147483646 seconds)',
    durationSeconds: 2147483646,
    kind: 'accepted',
    expectedStatus: 200,
    expectedDuration: 2147483646,
  },
  {
    name: 'accepts the maximum instruction duration (2147483647 seconds)',
    durationSeconds: 2147483647,
    kind: 'accepted',
    expectedStatus: 200,
    expectedDuration: 2147483647,
  },
  {
    name: 'rejects an instruction duration above the maximum (2147483648 seconds)',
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
