import type { Request } from 'express';

export interface RequestMeta {
  ipAddress: string | null;
  userAgent: string | null;
}

export function getRequestMeta(req: Request): RequestMeta {
  const ip = req.ip || req.socket.remoteAddress || null;
  const rawAgent = req.get('user-agent');
  const userAgent = rawAgent ? rawAgent.slice(0, 255) : null;
  return { ipAddress: ip, userAgent };
}
