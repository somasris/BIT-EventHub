import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { suspendMember, updateMemberRole } from '../modules/members/members.service.js';
import type { EmailService } from '../services/email.service.js';
import { hashPassword } from '../utils/crypto.js';
import { createInMemoryDb } from './helpers/inMemoryDb.js';

function extractCookieValue(setCookies: string[] | undefined, cookieName: string): string | null {
  if (!setCookies) return null;
  for (const header of setCookies) {
    const [pair] = header.split(';');
    if (!pair) continue;
    const eqIndex = pair.indexOf('=');
    if (eqIndex === -1) continue;
    if (pair.slice(0, eqIndex).trim() === cookieName) {
      return decodeURIComponent(pair.slice(eqIndex + 1).trim());
    }
  }
  return null;
}

describe('Phase 1 Admin Member Management & RBAC Integration Tests', () => {
  let db: ReturnType<typeof createInMemoryDb>;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    db = createInMemoryDb();
    const emailService: EmailService = {
      async sendPasswordResetEmail() {
        return { delivered: false, mode: 'unconfigured' };
      },
      async sendAccountSetupEmail() {
        return { delivered: false, mode: 'unconfigured' };
      },
    };
    app = createApp({ db, emailService, rateLimit: { enabled: false } });
  });

  async function seedUser(opts: {
    name: string;
    email: string;
    role: 'ADMIN' | 'MEMBER';
    status: 'PENDING_APPROVAL' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED';
  }) {
    const passwordHash = await hashPassword('AdminPass123');
    return db.user.create({
      data: {
        name: opts.name,
        email: opts.email,
        passwordHash,
        role: opts.role,
        status: opts.status,
        createdVia: 'ADMIN_CREATED',
        profile: {
          create: {
            department: 'CSE',
            yearOfStudy: 3,
            skills: [],
            interests: [],
          },
        },
      },
      include: { profile: true },
    });
  }

  async function loginAs(email: string, password = 'AdminPass123') {
    const agent = request.agent(app);
    const res = await agent.post('/api/v1/auth/login').send({ email, password });
    const csrf = extractCookieValue(res.headers['set-cookie'] as string[], 'beh_csrf')!;
    return { agent, csrf, user: res.body.data.user };
  }

  it('blocks unauthenticated users and non-admin members from admin endpoints', async () => {
    await seedUser({
      name: 'Regular Member',
      email: 'mem@bit.edu',
      role: 'MEMBER',
      status: 'ACTIVE',
    });

    const unauth = await request(app).get('/api/v1/admin/members');
    expect(unauth.status).toBe(401);

    const { agent } = await loginAs('mem@bit.edu');
    const forbiddenList = await agent.get('/api/v1/admin/members');
    expect(forbiddenList.status).toBe(403);
    expect(forbiddenList.body.error.code).toBe('FORBIDDEN');
  });

  it('approves and rejects pending registrations and records audit logs', async () => {
    await seedUser({ name: 'Lead Admin', email: 'admin@bit.edu', role: 'ADMIN', status: 'ACTIVE' });
    const pending1 = await seedUser({
      name: 'Pending One',
      email: 'p1@bit.edu',
      role: 'MEMBER',
      status: 'PENDING_APPROVAL',
    });
    const pending2 = await seedUser({
      name: 'Pending Two',
      email: 'p2@bit.edu',
      role: 'MEMBER',
      status: 'PENDING_APPROVAL',
    });

    const { agent, csrf } = await loginAs('admin@bit.edu');

    const approveRes = await agent
      .post(`/api/v1/admin/members/${pending1.id}/approve`)
      .set('x-csrf-token', csrf)
      .send({});
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.member.status).toBe('ACTIVE');

    // Approved member can now log in
    const loginApproved = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'p1@bit.edu', password: 'AdminPass123' });
    expect(loginApproved.status).toBe(200);

    const rejectRes = await agent
      .post(`/api/v1/admin/members/${pending2.id}/reject`)
      .set('x-csrf-token', csrf)
      .send({ reason: 'Not a registered BIT student' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.member.status).toBe('REJECTED');

    // Verify audit log recorded
    const detailRes = await agent.get(`/api/v1/admin/members/${pending2.id}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.auditLogs[0].action).toBe('MEMBER_REJECTED');
  });

  it('suspends active accounts (revoking live sessions) and reactivates them', async () => {
    await seedUser({ name: 'Lead Admin', email: 'admin@bit.edu', role: 'ADMIN', status: 'ACTIVE' });
    const target = await seedUser({
      name: 'Target Member',
      email: 'target@bit.edu',
      role: 'MEMBER',
      status: 'ACTIVE',
    });

    const memberSession = await loginAs('target@bit.edu');
    const adminSession = await loginAs('admin@bit.edu');

    // Member is currently authenticated
    expect((await memberSession.agent.get('/api/v1/auth/me')).status).toBe(200);

    // Admin suspends target
    const suspendRes = await adminSession.agent
      .post(`/api/v1/admin/members/${target.id}/suspend`)
      .set('x-csrf-token', adminSession.csrf)
      .send({ reason: 'Policy violation' });
    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.data.member.status).toBe('SUSPENDED');

    // Existing member session is immediately invalid
    expect((await memberSession.agent.get('/api/v1/auth/me')).status).toBe(401);

    // Admin reactivates target
    const reactivateRes = await adminSession.agent
      .post(`/api/v1/admin/members/${target.id}/reactivate`)
      .set('x-csrf-token', adminSession.csrf)
      .send({});
    expect(reactivateRes.status).toBe(200);
    expect(reactivateRes.body.data.member.status).toBe('ACTIVE');

    // Target can log in again
    const relogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'target@bit.edu', password: 'AdminPass123' });
    expect(relogin.status).toBe(200);
  });

  it('supports admin member creation with one-time temporary password and mandatory password change', async () => {
    await seedUser({ name: 'Lead Admin', email: 'admin@bit.edu', role: 'ADMIN', status: 'ACTIVE' });
    const { agent, csrf } = await loginAs('admin@bit.edu');

    const createRes = await agent.post('/api/v1/admin/members').set('x-csrf-token', csrf).send({
      name: 'Created Member',
      email: 'created@bit.edu',
      department: 'IT',
      yearOfStudy: 2,
      role: 'MEMBER',
      activateImmediately: true,
      credentialMode: 'TEMPORARY_PASSWORD',
    });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.member.mustChangePassword).toBe(true);
    const tempPassword = createRes.body.data.temporaryPassword as string;
    expect(tempPassword).toBeTruthy();

    const newMemberSession = await loginAs('created@bit.edu', tempPassword);
    expect(newMemberSession.user.mustChangePassword).toBe(true);

    const changeRes = await newMemberSession.agent
      .post('/api/v1/auth/change-password')
      .set('x-csrf-token', newMemberSession.csrf)
      .send({
        currentPassword: tempPassword,
        newPassword: 'UpdatedUserPass123',
        confirmNewPassword: 'UpdatedUserPass123',
      });
    expect(changeRes.status).toBe(200);
    expect(changeRes.body.data.user.mustChangePassword).toBe(false);
  });

  it('enforces last-admin protection on role revocation and allows demotion when another active admin exists', async () => {
    const admin1 = await seedUser({
      name: 'First Admin',
      email: 'admin1@bit.edu',
      role: 'ADMIN',
      status: 'ACTIVE',
    });
    const member = await seedUser({
      name: 'Promoted Candidate',
      email: 'cand@bit.edu',
      role: 'MEMBER',
      status: 'ACTIVE',
    });

    const admin1Session = await loginAs('admin1@bit.edu');

    // Cannot change own role
    const selfDemote = await admin1Session.agent
      .patch(`/api/v1/admin/members/${admin1.id}/role`)
      .set('x-csrf-token', admin1Session.csrf)
      .send({ role: 'MEMBER' });
    expect(selfDemote.status).toBe(400);
    expect(selfDemote.body.error.code).toBe('CANNOT_CHANGE_OWN_ROLE');

    // Promote candidate to ADMIN -> now 2 active admins exist
    const promoteRes = await admin1Session.agent
      .patch(`/api/v1/admin/members/${member.id}/role`)
      .set('x-csrf-token', admin1Session.csrf)
      .send({ role: 'ADMIN' });
    expect(promoteRes.status).toBe(200);
    expect(promoteRes.body.data.member.role).toBe('ADMIN');

    // Second admin logs in and demotes first admin (succeeds because 2 active admins exist)
    const admin2Session = await loginAs('cand@bit.edu');
    const demoteFirst = await admin2Session.agent
      .patch(`/api/v1/admin/members/${admin1.id}/role`)
      .set('x-csrf-token', admin2Session.csrf)
      .send({ role: 'MEMBER' });
    expect(demoteFirst.status).toBe(200);
    expect(demoteFirst.body.data.member.role).toBe('MEMBER');

    // Now admin2 is the last active admin -> admin2 cannot suspend or demote themselves
    const selfSuspend = await admin2Session.agent
      .post(`/api/v1/admin/members/${member.id}/suspend`)
      .set('x-csrf-token', admin2Session.csrf)
      .send({});
    expect(selfSuspend.status).toBe(400);

    // Verify search & status filtering in list endpoint too:
    const searchRes = await admin2Session.agent.get(
      '/api/v1/admin/members?search=First&status=ACTIVE',
    );
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.items).toHaveLength(1);
    expect(searchRes.body.data.items[0].email).toBe('admin1@bit.edu');

    // Direct guard verification: last active admin cannot be demoted or suspended
    await expect(
      updateMemberRole(db, admin1.id, member.id, 'MEMBER', { ipAddress: null, userAgent: null }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'LAST_ADMIN_PROTECTED' });

    await expect(
      suspendMember(db, admin1.id, member.id, 'Test', { ipAddress: null, userAgent: null }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'LAST_ADMIN_PROTECTED' });
  });
});
