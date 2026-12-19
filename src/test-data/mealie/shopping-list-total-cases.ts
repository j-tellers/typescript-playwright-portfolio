interface ShoppingListTotalCase {
  name: string;
  ingredients: { quantity: number; unit: 'cup' | 'pint' }[];
  expectedCups: number;
}

export const shoppingListTotalCases: ShoppingListTotalCase[] = [
  {
    name: 'adds equal quantities in the same unit',
    ingredients: [{ quantity: 1, unit: 'cup' }, { quantity: 1, unit: 'cup' }],
    expectedCups: 2,
  },
  {
    name: 'adds different quantities in the same unit',
    ingredients: [{ quantity: 1, unit: 'cup' }, { quantity: 3, unit: 'cup' }],
    expectedCups: 4,
  },
  {
    name: 'converts a pint followed by a cup',
    ingredients: [{ quantity: 1, unit: 'pint' }, { quantity: 1, unit: 'cup' }],
    expectedCups: 3,
  },
  {
    name: 'converts a cup followed by a pint',
    ingredients: [{ quantity: 1, unit: 'cup' }, { quantity: 1, unit: 'pint' }],
    expectedCups: 3,
  },
];
