import type { HealthPayload } from '@bit-event-hub/shared';
import type { Request, Response } from 'express';
import { env } from '../../config/env.js';
import { checkDatabaseHealth } from '../../services/database.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';

export async function getHealth(_req: Request, res: Response): Promise<void> {
  const database = await checkDatabaseHealth();

  const payload: HealthPayload = {
    status: 'ok',
    service: 'bit-event-hub-api',
    version: '0.1.0',
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Number(process.uptime().toFixed(2)),
    database,
  };

  sendSuccess(res, payload);
}
