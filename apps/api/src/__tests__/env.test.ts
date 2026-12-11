import { describe, expect, it } from 'vitest';
import { parseEnv } from '../config/env.js';

describe('API Environment Validation', () => {
  it('accepts valid defaults when optional variables are omitted', () => {
    const parsed = parseEnv({});
    expect(parsed.NODE_ENV).toBe('development');
    expect(parsed.API_PORT).toBe(4000);
    expect(parsed.API_PREFIX).toBe('/api/v1');
  });

  it('rejects invalid API_PORT or DATABASE_URL values', () => {
    expect(() =>
      parseEnv({
        API_PORT: 'not-a-number',
      }),
    ).toThrow(/Invalid API environment configuration/);

    expect(() =>
      parseEnv({
        DATABASE_URL: 'mysql://localhost:3306/invalid',
      }),
    ).toThrow(/PostgreSQL connection URI/);
  });
});
