import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { ensureRequestId } from '../utils/requestMeta.js';

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const requestId = ensureRequestId(req, res);

  if (env.NODE_ENV === 'test') {
    next();
    return;
  }

  const startTime = Date.now();
  res.on('finish', () => {
    const durationMs = Date.now() - startTime;
    console.info(
      `[API] req=${requestId} ${req.method} ${req.originalUrl} -> ${res.statusCode} (${durationMs}ms)`,
    );
  });

  next();
}
