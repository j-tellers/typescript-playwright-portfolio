import { z } from 'zod';
import type { RecipeIngredient } from './recipes';

export interface ShoppingListAddRecipeRequest {
  recipeId: string;
  recipeIncrementQuantity: number;
  recipeIngredients: RecipeIngredient[];
}

export const shoppingListResponseSchema = z.object({
  id: z.uuidv4(),
  listItems: z.array(z.object({
    quantity: z.number(),
    foodId: z.uuidv4().nullable(),
    unitId: z.uuidv4().nullable(),
  }).passthrough()),
}).passthrough();
