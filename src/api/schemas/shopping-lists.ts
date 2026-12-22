import { z } from 'zod';
import { foodResponseSchema, multiPurposeLabelSummarySchema } from './foods';
import {
  recipeDraftResponseSchema,
  recipeSummaryResponseSchema,
  unitResponseSchema,
  type RecipeIngredient,
} from './recipes';

export interface ShoppingListAddRecipeRequest {
  recipeId: string;
  recipeIncrementQuantity: number;
  recipeIngredients: RecipeIngredient[];
}

const uuid4 = z.uuidv4();
const dateTime = z.iso.datetime({ offset: true });
const extras = z.record(z.string(), z.unknown());

const shoppingListItemRecipeReferenceSchema = z.object({
  recipeId: uuid4,
  recipeQuantity: z.number(),
  recipeScale: z.number().nullable(),
  recipeNote: z.string().nullable(),
  id: uuid4,
  shoppingListItemId: uuid4,
}).passthrough();

const shoppingListItemResponseSchema = z.object({
  quantity: z.number(),
  unit: unitResponseSchema.nullable(),
  food: foodResponseSchema.nullable(),
  referencedRecipe: recipeDraftResponseSchema.nullable(),
  note: z.string().nullable(),
  display: z.string(),
  shoppingListId: uuid4,
  checked: z.boolean(),
  position: z.int(),
  foodId: uuid4.nullable(),
  labelId: uuid4.nullable(),
  unitId: uuid4.nullable(),
  extras: extras.nullable(),
  id: uuid4,
  groupId: uuid4,
  householdId: uuid4,
  label: multiPurposeLabelSummarySchema.nullable(),
  recipeReferences: z.array(shoppingListItemRecipeReferenceSchema),
  createdAt: dateTime.nullable(),
  updatedAt: dateTime.nullable(),
}).passthrough();

const shoppingListRecipeReferenceSchema = z.object({
  id: uuid4,
  shoppingListId: uuid4,
  recipeId: uuid4,
  recipeQuantity: z.number(),
  recipe: recipeSummaryResponseSchema,
}).passthrough();

const shoppingListLabelSettingSchema = z.object({
  shoppingListId: uuid4,
  labelId: uuid4,
  position: z.int(),
  id: uuid4,
  label: multiPurposeLabelSummarySchema,
}).passthrough();

export const shoppingListResponseSchema = z.object({
  name: z.string().nullable(),
  extras: extras.nullable(),
  createdAt: dateTime.nullable(),
  updatedAt: dateTime.nullable(),
  groupId: uuid4,
  userId: uuid4,
  id: uuid4,
  listItems: z.array(shoppingListItemResponseSchema),
  householdId: uuid4,
  recipeReferences: z.array(shoppingListRecipeReferenceSchema),
  labelSettings: z.array(shoppingListLabelSettingSchema),
}).passthrough();
