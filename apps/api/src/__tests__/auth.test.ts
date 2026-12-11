import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import type { EmailService } from '../services/email.service.js';
import { hashPassword } from '../utils/crypto.js';
import { createInMemoryDb } from './helpers/inMemoryDb.js';

interface CapturedEmail {
  type: 'password-reset' | 'account-setup';
  to: string;
  url: string;
}

function createTestHarness(rateLimitEnabled = false, authMax = 20) {
  const db = createInMemoryDb();
  const capturedEmails: CapturedEmail[] = [];
  const emailService: EmailService = {
    async sendPasswordResetEmail(params) {
      capturedEmails.push({ type: 'password-reset', to: params.to, url: params.resetUrl });
      return { delivered: true, mode: 'smtp' };
    },
    async sendAccountSetupEmail(params) {
      capturedEmails.push({ type: 'account-setup', to: params.to, url: params.setupUrl });
      return { delivered: true, mode: 'smtp' };
    },
  };

  const app = createApp({
    db,
    emailService,
    rateLimit: { enabled: rateLimitEnabled, authMax, passwordResetMax: authMax },
  });

  return { db, app, capturedEmails };
}

function extractCookieValue(setCookies: string[] | undefined, cookieName: string): string | null {
  if (!setCookies) return null;
  for (const header of setCookies) {
    const [pair] = header.split(';');
    if (!pair) continue;
    const eqIndex = pair.indexOf('=');
    if (eqIndex === -1) continue;
    const name = pair.slice(0, eqIndex).trim();
    const val = pair.slice(eqIndex + 1).trim();
    if (name === cookieName) {
      return decodeURIComponent(val);
    }
  }
  return null;
}

describe('Phase 1 Authentication & Profile Integration Tests', () => {
  let harness: ReturnType<typeof createTestHarness>;

  beforeEach(() => {
    harness = createTestHarness();
  });

  async function seedUser(overrides: {
    name?: string;
    email: string;
    password?: string;
    role?: 'ADMIN' | 'MEMBER';
    status?: 'PENDING_APPROVAL' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED';
  }) {
    const passwordHash = await hashPassword(overrides.password ?? 'StrongPass123');
    return harness.db.user.create({
      data: {
        name: overrides.name ?? 'Test User',
        email: overrides.email,
        passwordHash,
        role: overrides.role ?? 'MEMBER',
        status: overrides.status ?? 'ACTIVE',
        createdVia: 'SELF_REGISTERED',
        profile: {
          create: {
            department: 'Computer Science',
            yearOfStudy: 3,
            skills: ['TypeScript'],
            interests: ['Hackathons'],
          },
        },
      },
      include: { profile: true },
    });
  }

  it('registers a new member in PENDING_APPROVAL status without exposing passwordHash', async () => {
    const res = await request(harness.app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Ada Lovelace',
        email: 'ada@bit.edu',
        password: 'Password123',
        confirmPassword: 'Password123',
        department: 'CSE',
        yearOfStudy: 2,
        bio: 'Systems enthusiast',
        skills: ['C++', 'Rust'],
        interests: ['Algorithms'],
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.status).toBe('PENDING_APPROVAL');
    expect(res.body.data.user.role).toBe('MEMBER');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('rejects duplicate email registration with 409', async () => {
    await seedUser({ email: 'dup@bit.edu' });

    const res = await request(harness.app).post('/api/v1/auth/register').send({
      name: 'Duplicate User',
      email: 'DUP@bit.edu',
      password: 'Password123',
      confirmPassword: 'Password123',
      department: 'ECE',
      yearOfStudy: 2,
    });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('rejects invalid registration input via Zod validation', async () => {
    const res = await request(harness.app).post('/api/v1/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: 'weak',
      confirmPassword: 'different',
      department: '',
      yearOfStudy: 9,
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('allows active member login, persists session across requests, enforces CSRF, and invalidates on logout', async () => {
    await seedUser({ email: 'active@bit.edu', password: 'Password123', status: 'ACTIVE' });

    const agent = request.agent(harness.app);
    const loginRes = await agent.post('/api/v1/auth/login').send({
      email: 'active@bit.edu',
      password: 'Password123',
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.email).toBe('active@bit.edu');
    expect(loginRes.body.data.user.passwordHash).toBeUndefined();

    const setCookies = loginRes.headers['set-cookie'] as string[] | undefined;
    const sessionCookie = extractCookieValue(setCookies, 'beh_session');
    const csrfCookie = extractCookieValue(setCookies, 'beh_csrf');
    expect(sessionCookie).toBeTruthy();
    expect(csrfCookie).toBeTruthy();

    // Session persistence via /auth/me
    const meRes = await agent.get('/api/v1/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('active@bit.edu');

    // CSRF rejection when header missing on state-changing call
    const noCsrfRes = await agent.post('/api/v1/auth/logout');
    expect(noCsrfRes.status).toBe(403);
    expect(noCsrfRes.body.error.code).toBe('CSRF_TOKEN_INVALID');

    // Valid logout with CSRF token invalidates session
    const logoutRes = await agent.post('/api/v1/auth/logout').set('x-csrf-token', csrfCookie!);
    expect(logoutRes.status).toBe(200);

    // Subsequent /auth/me fails after logout
    const afterLogoutMe = await agent
      .get('/api/v1/auth/me')
      .set('Cookie', `beh_session=${sessionCookie}`);
    expect(afterLogoutMe.status).toBe(401);
  });

  it('uses generic error message for non-existent email or wrong password', async () => {
    await seedUser({ email: 'real@bit.edu', password: 'Password123', status: 'ACTIVE' });

    const unknownRes = await request(harness.app).post('/api/v1/auth/login').send({
      email: 'missing@bit.edu',
      password: 'Password123',
    });
    const wrongPassRes = await request(harness.app).post('/api/v1/auth/login').send({
      email: 'real@bit.edu',
      password: 'WrongPassword123',
    });

    expect(unknownRes.status).toBe(401);
    expect(wrongPassRes.status).toBe(401);
    expect(unknownRes.body.error.message).toBe('Invalid email or password.');
    expect(wrongPassRes.body.error.message).toBe('Invalid email or password.');
  });

  it('blocks login for PENDING_APPROVAL, REJECTED, and SUSPENDED accounts', async () => {
    await seedUser({ email: 'pending@bit.edu', status: 'PENDING_APPROVAL' });
    await seedUser({ email: 'rejected@bit.edu', status: 'REJECTED' });
    await seedUser({ email: 'suspended@bit.edu', status: 'SUSPENDED' });

    const pendingRes = await request(harness.app)
      .post('/api/v1/auth/login')
      .send({ email: 'pending@bit.edu', password: 'StrongPass123' });
    expect(pendingRes.status).toBe(403);
    expect(pendingRes.body.error.code).toBe('ACCOUNT_PENDING_APPROVAL');
    expect(pendingRes.headers['set-cookie']).toBeUndefined();

    const rejectedRes = await request(harness.app)
      .post('/api/v1/auth/login')
      .send({ email: 'rejected@bit.edu', password: 'StrongPass123' });
    expect(rejectedRes.status).toBe(403);
    expect(rejectedRes.body.error.code).toBe('ACCOUNT_INACTIVE');

    const suspendedRes = await request(harness.app)
      .post('/api/v1/auth/login')
      .send({ email: 'suspended@bit.edu', password: 'StrongPass123' });
    expect(suspendedRes.status).toBe(403);
    expect(suspendedRes.body.error.code).toBe('ACCOUNT_INACTIVE');
  });

  it('completes forgot-password and reset-password flow with single-use token expiry and session revocation', async () => {
    await seedUser({ email: 'reset@bit.edu', password: 'OldPassword123', status: 'ACTIVE' });

    const agent = request.agent(harness.app);
    await agent
      .post('/api/v1/auth/login')
      .send({ email: 'reset@bit.edu', password: 'OldPassword123' });

    const forgotRes = await request(harness.app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'reset@bit.edu' });
    expect(forgotRes.status).toBe(200);
    expect(harness.capturedEmails).toHaveLength(1);

    const token = new URL(harness.capturedEmails[0]!.url).searchParams.get('token')!;
    expect(token.length).toBeGreaterThan(20);

    const resetRes = await request(harness.app).post('/api/v1/auth/reset-password').send({
      token,
      password: 'NewPassword123',
      confirmPassword: 'NewPassword123',
    });
    expect(resetRes.status).toBe(200);

    // Token cannot be reused
    const reuseRes = await request(harness.app).post('/api/v1/auth/reset-password').send({
      token,
      password: 'AnotherPass123',
      confirmPassword: 'AnotherPass123',
    });
    expect(reuseRes.status).toBe(400);

    // Prior session was invalidated
    const staleMe = await agent.get('/api/v1/auth/me');
    expect(staleMe.status).toBe(401);

    // New password works
    const newLogin = await request(harness.app).post('/api/v1/auth/login').send({
      email: 'reset@bit.edu',
      password: 'NewPassword123',
    });
    expect(newLogin.status).toBe(200);
  });

  it('allows profile retrieval and updates while rejecting protected role/status fields', async () => {
    await seedUser({ email: 'member@bit.edu', password: 'Password123', status: 'ACTIVE' });

    const agent = request.agent(harness.app);
    const loginRes = await agent
      .post('/api/v1/auth/login')
      .send({ email: 'member@bit.edu', password: 'Password123' });
    const csrf = extractCookieValue(loginRes.headers['set-cookie'] as string[], 'beh_csrf')!;

    const getRes = await agent.get('/api/v1/profile');
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.user.profile.department).toBe('Computer Science');

    const updateRes = await agent
      .patch('/api/v1/profile')
      .set('x-csrf-token', csrf)
      .send({
        name: 'Updated Name',
        department: 'AI & Data Science',
        yearOfStudy: 4,
        bio: 'Building backend services',
        skills: ['Node.js', 'Prisma'],
        interests: ['Cloud', 'Hackathons'],
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.user.name).toBe('Updated Name');
    expect(updateRes.body.data.user.profile.department).toBe('AI & Data Science');

    // Attempt to escalate role via strict profile endpoint
    const escalateRes = await agent.patch('/api/v1/profile').set('x-csrf-token', csrf).send({
      name: 'Updated Name',
      department: 'AI & Data Science',
      yearOfStudy: 4,
      skills: [],
      interests: [],
      role: 'ADMIN',
    });
    expect(escalateRes.status).toBe(400);
    expect(escalateRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rate limits excessive authentication attempts when enabled', async () => {
    const limited = createTestHarness(true, 2);
    await request(limited.app).post('/api/v1/auth/login').send({ email: 'a@b.com', password: 'x' });
    await request(limited.app).post('/api/v1/auth/login').send({ email: 'a@b.com', password: 'x' });
    const third = await request(limited.app)
      .post('/api/v1/auth/login')
      .send({ email: 'a@b.com', password: 'x' });

    expect(third.status).toBe(429);
    expect(third.body.error.code).toBe('RATE_LIMITED');
  });
});
