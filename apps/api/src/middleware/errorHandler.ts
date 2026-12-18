import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { sendError } from '../utils/apiResponse.js';
import { getRequestId } from '../utils/requestMeta.js';

export class HttpError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function notFoundHandler(req: Request, res: Response): void {
  sendError(
    res,
    404,
    'ROUTE_NOT_FOUND',
    `Route ${req.method} ${req.originalUrl} does not exist.`,
    undefined,
    getRequestId(res),
  );
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const requestId = getRequestId(res);

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
      code: issue.code,
    }));
    sendError(res, 400, 'VALIDATION_ERROR', 'Request validation failed.', details, requestId);
    return;
  }

  if (err instanceof HttpError) {
    sendError(res, err.statusCode, err.code, err.message, undefined, requestId);
    return;
  }

  if (
    err instanceof SyntaxError &&
    'type' in err &&
    (err as { type?: string }).type === 'entity.parse.failed'
  ) {
    sendError(res, 400, 'INVALID_JSON', 'Malformed JSON request body.', undefined, requestId);
    return;
  }

  const message =
    env.NODE_ENV === 'production'
      ? 'An unexpected internal error occurred.'
      : err instanceof Error
        ? err.message
        : 'Unknown internal error.';

  if (env.NODE_ENV !== 'test') {
    console.error(`[API ERROR] req=${requestId ?? 'unknown'}`, err);
  }

  sendError(res, 500, 'INTERNAL_SERVER_ERROR', message, undefined, requestId);
}
