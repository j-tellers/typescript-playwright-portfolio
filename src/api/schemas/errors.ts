import { z } from 'zod';

export const stringDetailErrorSchema = z.object({
  detail: z.string(),
}).passthrough();

export const permissionErrorSchema = z.object({
  detail: z.object({
    message: z.string(),
    error: z.boolean(),
    exception: z.null(),
  }).passthrough(),
}).passthrough();

const validationErrorSchema = z.object({
  loc: z.array(z.union([z.string(), z.number()])),
  msg: z.string(),
  type: z.string(),
  input: z.unknown().optional(),
  ctx: z.record(z.string(), z.unknown()).optional(),
}).passthrough();

export const httpValidationErrorSchema = z.object({
  detail: z.array(validationErrorSchema).optional(),
}).passthrough();
