import { z } from 'zod';

export type FoodCreateRequest = {
  id?: string | null;
  name: string;
  pluralName?: string | null;
  description?: string;
  extras?: Record<string, unknown> | null;
  labelId?: string | null;
  aliases?: { name: string }[];
  substitutions?: { substituteFoodId?: string | null; note?: string | null }[];
  householdsWithIngredientFood?: string[];
};

export type FoodListParams = {
  search?: string | null;
  orderBy?: string | null;
  orderByNullPosition?: 'first' | 'last' | null;
  orderDirection?: 'asc' | 'desc';
  queryFilter?: string | null;
  paginationSeed?: string | null;
  page?: number;
  perPage?: number;
};

const uuid4 = z.uuidv4();
const dateTime = z.iso.datetime({ offset: true });
const extras = z.record(z.string(), z.unknown());
const alias = z.object({ name: z.string() }).passthrough();

const foodSummary = z.object({
  id: uuid4,
  name: z.string(),
  pluralName: z.string().nullable(),
}).passthrough();

const foodSubstitutionCreate = z.object({
  substituteFoodId: uuid4.nullable().optional(),
  note: z.string().nullable().optional(),
}).passthrough();

export const foodSubstitutionSchema = foodSubstitutionCreate.extend({
  substituteFood: foodSummary.nullable().optional(),
});

export const foodCreateSchema = z.object({
  id: uuid4.nullable().optional(),
  name: z.string(),
  pluralName: z.string().nullable().optional(),
  description: z.string().optional(),
  extras: extras.nullable().optional(),
  labelId: uuid4.nullable().optional(),
  aliases: z.array(alias).optional(),
  substitutions: z.array(foodSubstitutionCreate).optional(),
  householdsWithIngredientFood: z.array(z.string()).optional(),
}).passthrough();

export const multiPurposeLabelSummarySchema = z.object({
  name: z.string(),
  color: z.string(),
  groupId: uuid4,
  id: uuid4,
}).passthrough();

export const foodResponseSchema = z.object({
  id: uuid4,
  name: z.string(),
  pluralName: z.string().nullable(),
  description: z.string(),
  extras: extras.nullable(),
  labelId: uuid4.nullable(),
  aliases: z.array(alias),
  substitutions: z.array(foodSubstitutionSchema),
  householdsWithIngredientFood: z.array(z.string()),
  label: multiPurposeLabelSummarySchema.nullable(),
  recipeCount: z.int(),
  createdAt: dateTime.nullable(),
  updatedAt: dateTime.nullable(),
}).passthrough();

export const foodPaginationResponseSchema = z.object({
  page: z.int().min(1),
  per_page: z.int(),
  total: z.int().min(0),
  total_pages: z.int(),
  items: z.array(foodResponseSchema),
  next: z.string().nullable(),
  previous: z.string().nullable(),
}).passthrough();
