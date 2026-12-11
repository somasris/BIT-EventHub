import { describe, expect, it } from 'vitest';
import {
  API_BASE_PATH,
  APP_NAME,
  USER_ROLES,
  healthResponseSchema,
  paginationQuerySchema,
} from '../index.js';

describe('@bit-event-hub/shared', () => {
  it('exports expected platform constants', () => {
    expect(APP_NAME).toBe('BIT Event Hub');
    expect(API_BASE_PATH).toBe('/api/v1');
    expect(USER_ROLES).toEqual(['PUBLIC', 'MEMBER', 'ADMIN']);
  });

  it('validates a standard health response payload', () => {
    const parsed = healthResponseSchema.parse({
      success: true,
      data: {
        status: 'ok',
        service: 'bit-event-hub-api',
        version: '0.1.0',
        environment: 'test',
        timestamp: new Date().toISOString(),
        uptimeSeconds: 1.5,
        database: {
          status: 'not_configured',
        },
      },
      meta: {
        timestamp: new Date().toISOString(),
      },
    });

    expect(parsed.data.status).toBe('ok');
  });

  it('applies default pagination bounds', () => {
    const query = paginationQuerySchema.parse({});
    expect(query).toEqual({ page: 1, pageSize: 20 });
  });
});
