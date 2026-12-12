interface RecipeCreationTime {
  hours: number;
  minutes: number;
  display: string;
}

interface RecipeCreationIngredient {
  foodName: string;
  quantity: string;
  unitName: string;
  note?: string;
}

interface RecipeCreationInstruction {
  text: string;
  minutes: number;
  displayTime: string;
}

interface RecipeCreationCase {
  name: string;
  description: string;
  servings: number;
  servingsDisplay: string;
  prepTime: RecipeCreationTime;
  cookTime: RecipeCreationTime;
  totalTime: RecipeCreationTime;
  ingredients: RecipeCreationIngredient[];
  instructions: RecipeCreationInstruction[];
}

export const recipeCreationCases: RecipeCreationCase[] = [
  {
    name: 'Tomato Garlic Pasta',
    description: 'A quick pasta with tomatoes and garlic.',
    servings: 3,
    servingsDisplay: 'Serves 3',
    prepTime: { hours: 0, minutes: 15, display: '15 minutes' },
    cookTime: { hours: 0, minutes: 20, display: '20 minutes' },
    totalTime: { hours: 0, minutes: 35, display: '35 minutes' },
    ingredients: [
      { foodName: 'Dry pasta', quantity: '250', unitName: 'gram' },
      { foodName: 'Tomatoes', quantity: '2', unitName: 'piece' },
      { foodName: 'Garlic', quantity: '2', unitName: 'clove', note: 'minced' },
    ],
    instructions: [
      { text: 'Boil the pasta until tender.', minutes: 10, displayTime: '10m' },
      { text: 'Cook the tomatoes and garlic, then combine with the pasta.', minutes: 15, displayTime: '15m' },
    ],
  },
  {
    name: 'Baked Berry Oatmeal',
    description: 'A warm baked oatmeal with berries.',
    servings: 4,
    servingsDisplay: 'Serves 4',
    prepTime: { hours: 1, minutes: 5, display: '1 hour 5 minutes' },
    cookTime: { hours: 1, minutes: 15, display: '1 hour 15 minutes' },
    totalTime: { hours: 2, minutes: 20, display: '2 hours 20 minutes' },
    ingredients: [
      { foodName: 'Rolled oats', quantity: '2', unitName: 'cup' },
      { foodName: 'Milk', quantity: '300', unitName: 'milliliter' },
      { foodName: 'Mixed berries', quantity: '100', unitName: 'gram', note: 'fresh or frozen' },
    ],
    instructions: [
      { text: 'Combine the oats and milk in a baking dish.', minutes: 10, displayTime: '10m' },
      { text: 'Bake until the oats are set and the berries are soft.', minutes: 60, displayTime: '1h' },
    ],
  },
  {
    name: 'Lemon Chickpea Stew',
    description: 'A hearty chickpea stew finished with lemon.',
    servings: 5,
    servingsDisplay: 'Serves 5',
    prepTime: { hours: 0, minutes: 40, display: '40 minutes' },
    cookTime: { hours: 1, minutes: 25, display: '1 hour 25 minutes' },
    totalTime: { hours: 2, minutes: 5, display: '2 hours 5 minutes' },
    ingredients: [
      { foodName: 'Chickpeas', quantity: '2', unitName: 'can' },
      { foodName: 'Vegetable stock', quantity: '500', unitName: 'milliliter' },
      { foodName: 'Lemon', quantity: '1', unitName: 'piece', note: 'juiced' },
    ],
    instructions: [
      { text: 'Simmer the chickpeas in vegetable stock.', minutes: 45, displayTime: '45m' },
      { text: 'Stir in the lemon juice and simmer until thickened.', minutes: 20, displayTime: '20m' },
    ],
  },
];
