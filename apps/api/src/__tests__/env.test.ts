import { describe, expect, it } from 'vitest';
import { parseEnv } from '../config/env.js';

describe('API Environment Validation', () => {
  it('accepts valid defaults when optional variables are omitted', () => {
    const parsed = parseEnv({});
    expect(parsed.NODE_ENV).toBe('development');
    expect(parsed.API_PORT).toBe(4000);
    expect(parsed.API_PREFIX).toBe('/api/v1');
    expect(parsed.TRUST_PROXY).toBe(false);
    expect(parsed.REMINDER_SCHEDULER_ENABLED).toBe(true);
    expect(parsed.REMINDER_INTERVAL_MINUTES).toBe(15);
  });

  it('rejects invalid API_PORT, DATABASE_URL, TRUST_PROXY, or wildcard CORS_ORIGIN', () => {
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

    expect(() =>
      parseEnv({
        CORS_ORIGIN: '*',
      }),
    ).toThrow(/wildcard "\*"/);

    expect(() =>
      parseEnv({
        TRUST_PROXY: '99',
      }),
    ).toThrow(/TRUST_PROXY/);

    expect(parseEnv({ TRUST_PROXY: '1' }).TRUST_PROXY).toBe(1);
    expect(parseEnv({ TRUST_PROXY: 'true' }).TRUST_PROXY).toBe(true);
    expect(parseEnv({ PORT: '10000', API_PORT: '4000' }).PORT).toBe(10000);
    expect(parseEnv({ NODE_ENV: 'production' }).HOST).toBe('0.0.0.0');
    expect(
      parseEnv({ AI_FALLBACK_MODELS: 'gemini-3.1-flash-lite,gemini-3-flash-preview' })
        .AI_FALLBACK_MODELS,
    ).toBe('gemini-3.1-flash-lite,gemini-3-flash-preview');
  });
});
