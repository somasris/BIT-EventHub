import crypto from 'node:crypto';
import type { Request, Response } from 'express';

export interface RequestMeta {
  ipAddress: string | null;
  userAgent: string | null;
  requestId?: string;
}

const VALID_REQUEST_ID = /^[a-zA-Z0-9._-]{8,64}$/;

export function ensureRequestId(req: Request, res: Response): string {
  const existing = res.locals.requestId as string | undefined;
  if (existing) {
    return existing;
  }

  const incoming = req.get('x-request-id')?.trim();
  const requestId = incoming && VALID_REQUEST_ID.test(incoming) ? incoming : crypto.randomUUID();
  res.locals.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  return requestId;
}

export function getRequestId(res: Response): string | undefined {
  return res.locals.requestId as string | undefined;
}

export function getRequestMeta(req: Request, res?: Response): RequestMeta {
  const ip = req.ip || req.socket.remoteAddress || null;
  const rawAgent = req.get('user-agent');
  const userAgent = rawAgent ? rawAgent.slice(0, 255) : null;
  const requestId = res ? ensureRequestId(req, res) : undefined;
  return { ipAddress: ip, userAgent, ...(requestId ? { requestId } : {}) };
}
