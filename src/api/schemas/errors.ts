import { z } from 'zod';

export const stringDetailErrorSchema = z.object({
  detail: z.string(),
}).passthrough();

const objectDetail = z.object({
  message: z.string(),
  error: z.boolean(),
  exception: z.null(),
}).passthrough();

export const messageDetailErrorSchema = z.object({
  detail: objectDetail.pick({ message: true }),
}).passthrough();

export const objectDetailErrorSchema = z.object({
  detail: objectDetail,
}).passthrough();

const validationErrorSchema = z.object({
  loc: z.array(z.union([z.string(), z.number()])),
  msg: z.string(),
  type: z.string(),
  input: z.unknown().optional(),
  ctx: z.record(z.string(), z.unknown()).optional(),
}).passthrough();

export const validationErrorResponseSchema = z.object({
  detail: z.array(validationErrorSchema),
}).passthrough();
