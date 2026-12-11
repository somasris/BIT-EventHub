import { healthResponseSchema, type HealthPayload } from '@bit-event-hub/shared';
import { webEnv } from './env';

export class ApiClientError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
  }
}

export async function fetchApiHealth(): Promise<HealthPayload> {
  const response = await fetch(`${webEnv.apiBaseUrl}/health`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new ApiClientError(`Health endpoint returned HTTP ${response.status}`, response.status);
  }

  const rawBody: unknown = await response.json();
  const parsed = healthResponseSchema.parse(rawBody);
  return parsed.data;
}
