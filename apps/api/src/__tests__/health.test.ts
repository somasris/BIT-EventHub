import { healthResponseSchema } from '@bit-event-hub/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';

describe('API Health & Foundation Smoke Tests', () => {
  const app = createApp();

  it('GET /api/v1/health returns a valid health payload', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    const parsed = healthResponseSchema.parse(response.body);
    expect(parsed.success).toBe(true);
    expect(parsed.data.status).toBe('ok');
    expect(parsed.data.service).toBe('bit-event-hub-api');
  });

  it('GET / returns API metadata with health endpoint reference', async () => {
    const response = await request(app).get('/');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.healthEndpoint).toBe('/api/v1/health');
  });

  it('returns standardized 404 JSON for unknown routes', async () => {
    const response = await request(app).get('/api/v1/non-existent');

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('ROUTE_NOT_FOUND');
  });
});
