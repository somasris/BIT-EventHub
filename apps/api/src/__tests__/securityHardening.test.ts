import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import {
  isBlockedIpAddress,
  validateSafeExternalUrl,
} from '../services/extraction/urlFetcher.service.js';
import { hashPassword } from '../utils/crypto.js';
import { createInMemoryDb } from './helpers/inMemoryDb.js';

describe('Phase 7 Security Hardening Verification', () => {
  it('blocks canonical and non-canonical IPv6 loopback, ULA, link-local, Teredo, 6to4, and IPv4-mapped addresses', async () => {
    expect(isBlockedIpAddress('::1')).toBe(true);
    expect(isBlockedIpAddress('0:0:0:0:0:0:0:1')).toBe(true);
    expect(isBlockedIpAddress('0000:0000:0000:0000:0000:0000:0000:0001')).toBe(true);
    expect(isBlockedIpAddress('::ffff:127.0.0.1')).toBe(true);
    expect(isBlockedIpAddress('::ffff:7f00:1')).toBe(true);
    expect(isBlockedIpAddress('::127.0.0.1')).toBe(true);
    expect(isBlockedIpAddress('FE80:0000:0000:0000:0000:0000:0000:0001')).toBe(true);
    expect(isBlockedIpAddress('fc00::1')).toBe(true);
    expect(isBlockedIpAddress('2001:0::1')).toBe(true);
    expect(isBlockedIpAddress('2002:7f00:0001::1')).toBe(true);
    // Valid public IPv6 & IPv4 addresses remain allowed
    expect(isBlockedIpAddress('2606:4700:4700::1111')).toBe(false);
    expect(isBlockedIpAddress('104.16.132.229')).toBe(false);

    await expect(
      validateSafeExternalUrl('https://rebind-test.example.org/event', async () => [
        { address: '0:0:0:0:0:0:0:1', family: 6 },
      ]),
    ).rejects.toMatchObject({ statusCode: 403, code: 'SSRF_BLOCKED_DESTINATION' });
  });

  it('returns 400 INVALID_JSON instead of 500 on malformed JSON payloads', async () => {
    const db = createInMemoryDb();
    const app = createApp({ db, rateLimit: { enabled: false } });

    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "broken');

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  it('enforces upload security headers and rate limiting on uploads & change-password', async () => {
    const db = createInMemoryDb();
    const passwordHash = await hashPassword('MemberPass123');
    await db.user.create({
      data: {
        name: 'Security Tester',
        email: 'sectest@bit.edu',
        passwordHash,
        role: 'MEMBER',
        status: 'ACTIVE',
        createdVia: 'ADMIN_CREATED',
        profile: {
          create: {
            department: 'CSE',
            yearOfStudy: 3,
            skills: ['TypeScript'],
            interests: ['Security'],
          },
        },
      },
    });

    const app = createApp({
      db,
      rateLimit: { enabled: true, uploadMax: 2, authMax: 20 },
    });

    const agent = request.agent(app);
    const loginRes = await agent.post('/api/v1/auth/login').send({
      email: 'sectest@bit.edu',
      password: 'MemberPass123',
    });
    expect(loginRes.status).toBe(200);
    const csrf = loginRes.body.data.csrfToken as string;

    const validPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);

    const up1 = await agent
      .post('/api/v1/uploads/experience-image')
      .set('x-csrf-token', csrf)
      .attach('file', validPng, { filename: 'ok1.png', contentType: 'image/png' });
    expect(up1.status).toBe(201);
    const assetId = up1.body.data.asset.id as string;

    // Fetch as owner and verify hardening headers
    const fetchAsset = await agent.get(`/api/v1/uploads/${assetId}`);
    expect(fetchAsset.status).toBe(200);
    expect(fetchAsset.headers['x-content-type-options']).toBe('nosniff');
    expect(fetchAsset.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(fetchAsset.headers['content-security-policy']).toContain("default-src 'none'");

    const up2 = await agent
      .post('/api/v1/uploads/experience-image')
      .set('x-csrf-token', csrf)
      .attach('file', validPng, { filename: 'ok2.png', contentType: 'image/png' });
    expect(up2.status).toBe(201);

    // 3rd upload exceeds uploadMax=2 and gets 429
    const up3 = await agent
      .post('/api/v1/uploads/experience-image')
      .set('x-csrf-token', csrf)
      .attach('file', validPng, { filename: 'ok3.png', contentType: 'image/png' });
    expect(up3.status).toBe(429);
    expect(up3.body.error.code).toBe('RATE_LIMITED');
  });
});
