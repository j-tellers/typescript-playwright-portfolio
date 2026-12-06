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
