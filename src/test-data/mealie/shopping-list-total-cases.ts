interface ShoppingListTotalCase {
  name: string;
  ingredients: { quantity: number; unit: 'cup' | 'pint' }[];
  expectedCups: number;
  expectedFailure: boolean;
}

export const shoppingListTotalCases: ShoppingListTotalCase[] = [
  {
    name: 'adds equal quantities in the same unit',
    ingredients: [{ quantity: 1, unit: 'cup' }, { quantity: 1, unit: 'cup' }],
    expectedCups: 2,
    expectedFailure: false,
  },
  {
    name: 'adds different quantities in the same unit',
    ingredients: [{ quantity: 1, unit: 'cup' }, { quantity: 3, unit: 'cup' }],
    expectedCups: 4,
    expectedFailure: false,
  },
  {
    name: 'converts a pint followed by a cup',
    ingredients: [{ quantity: 1, unit: 'pint' }, { quantity: 1, unit: 'cup' }],
    expectedCups: 3,
    expectedFailure: true,
  },
  {
    name: 'converts a cup followed by a pint',
    ingredients: [{ quantity: 1, unit: 'cup' }, { quantity: 1, unit: 'pint' }],
    expectedCups: 3,
    expectedFailure: true,
  },
];
