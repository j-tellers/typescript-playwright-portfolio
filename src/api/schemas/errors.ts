import { z } from 'zod';

export const stringDetailErrorSchema = z.looseObject({
  detail: z.string(),
});

const objectDetail = z.looseObject({
  message: z.string(),
  error: z.boolean(),
  exception: z.null(),
});

export const messageDetailErrorSchema = z.looseObject({
  detail: objectDetail.pick({ message: true }),
});

export const objectDetailErrorSchema = z.looseObject({
  detail: objectDetail,
});

const validationErrorSchema = z.looseObject({
  loc: z.array(z.union([z.string(), z.number()])),
  msg: z.string(),
  type: z.string(),
  input: z.unknown().optional(),
  ctx: z.record(z.string(), z.unknown()).optional(),
});

export const validationErrorResponseSchema = z.looseObject({
  detail: z.array(validationErrorSchema),
});
