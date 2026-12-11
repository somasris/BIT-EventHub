import { z } from 'zod';
import { createApiSuccessSchema } from './api.schema.js';

export const databaseHealthStatusSchema = z.enum(['connected', 'not_configured', 'unreachable']);

export const healthPayloadSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  service: z.string(),
  version: z.string(),
  environment: z.string(),
  timestamp: z.string(),
  uptimeSeconds: z.number().nonnegative(),
  database: z.object({
    status: databaseHealthStatusSchema,
    message: z.string().optional(),
  }),
});

export const healthResponseSchema = createApiSuccessSchema(healthPayloadSchema);
