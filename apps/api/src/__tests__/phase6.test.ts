import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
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

const VALID_PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const VALID_PDF_BYTES = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');

describe('Phase 6 Achievements, Experience Sharing, Uploads & Analytics API Tests', () => {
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

  async function seedUser(
    role: 'ADMIN' | 'MEMBER',
    email: string,
    opts: { name?: string; department?: string; status?: 'ACTIVE' | 'PENDING_APPROVAL' } = {},
  ) {
    const passwordHash = await hashPassword('PassWord123');
    return db.user.create({
      data: {
        name: opts.name ?? (role === 'ADMIN' ? 'Admin User' : 'Member User'),
        email,
        passwordHash,
        role,
        status: opts.status ?? 'ACTIVE',
        createdVia: 'ADMIN_CREATED',
        profile: {
          create: {
            department: opts.department ?? 'CSE',
            yearOfStudy: 3,
            skills: ['TypeScript', 'PostgreSQL'],
            interests: ['Hackathons'],
          },
        },
      },
      include: { profile: true },
    });
  }

  async function loginAs(email: string) {
    const agent = request.agent(app);
    const res = await agent.post('/api/v1/auth/login').send({ email, password: 'PassWord123' });
    const csrf = extractCookieValue(res.headers['set-cookie'] as string[], 'beh_csrf')!;
    return { agent, csrf };
  }

  async function seedPublishedEvent(adminId: string, title = 'BIT Cloud Hack 2026') {
    const cat = await db.eventCategory.create({
      data: { name: 'Hackathons', slug: 'hackathons', sortOrder: 1 },
    });
    return db.event.create({
      data: {
        title,
        slug: `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`,
        shortDescription: '24-hour national cloud and systems hackathon for engineering teams.',
        description: 'Detailed competition information for BIT Event Hub participants.',
        organiser: 'BIT Cloud Guild',
        categoryId: cat.id,
        participationType: 'BOTH',
        minimumTeamSize: 1,
        maximumTeamSize: 4,
        mode: 'HYBRID',
        status: 'PUBLISHED',
        publishedAt: new Date(),
        createdById: adminId,
      },
    });
  }

  it('validates uploaded certificates/images and enforces visibility-scoped access', async () => {
    await seedUser('MEMBER', 'alice@bit.edu', { name: 'Alice Member' });
    await seedUser('MEMBER', 'bob@bit.edu', { name: 'Bob Member' });

    const alice = await loginAs('alice@bit.edu');
    const bob = await loginAs('bob@bit.edu');

    // Unauthenticated upload blocked
    const anonUpload = await request(app)
      .post('/api/v1/uploads/achievement-proof')
      .attach('file', VALID_PDF_BYTES, { filename: 'cert.pdf', contentType: 'application/pdf' });
    expect(anonUpload.status).toBe(401);

    // Reject spoofed SVG payload pretending to be PNG
    const spoofedRes = await alice.agent
      .post('/api/v1/uploads/experience-image')
      .set('x-csrf-token', alice.csrf)
      .attach('file', Buffer.from('<svg><script>alert(1)</script></svg>'), {
        filename: 'evil.png',
        contentType: 'image/png',
      });
    expect(spoofedRes.status).toBe(400);

    // Reject PDF on experience-image endpoint
    const pdfOnImgRes = await alice.agent
      .post('/api/v1/uploads/experience-image')
      .set('x-csrf-token', alice.csrf)
      .attach('file', VALID_PDF_BYTES, {
        filename: 'doc.pdf',
        contentType: 'application/pdf',
      });
    expect(pdfOnImgRes.status).toBe(400);

    // Valid PDF upload for achievement proof succeeds
    const pdfUploadRes = await alice.agent
      .post('/api/v1/uploads/achievement-proof')
      .set('x-csrf-token', alice.csrf)
      .attach('file', VALID_PDF_BYTES, {
        filename: 'hackathon-cert.pdf',
        contentType: 'application/pdf',
      });
    expect(pdfUploadRes.status).toBe(201);
    const pdfAssetId = pdfUploadRes.body.data.asset.id as string;

    // Attach to PRIVATE achievement
    const achRes = await alice.agent
      .post('/api/v1/member/achievements')
      .set('x-csrf-token', alice.csrf)
      .send({
        title: 'Private Award Proof',
        category: 'HACKATHON',
        eventName: 'BIT Internal Hack',
        achievementDate: '2026-10-10',
        level: 'WINNER',
        visibility: 'PRIVATE',
        proofFileId: pdfAssetId,
      });
    expect(achRes.status).toBe(201);

    // Bob and anonymous visitors cannot access Alice's PRIVATE proof
    const anonView = await request(app).get(`/api/v1/uploads/${pdfAssetId}`);
    expect(anonView.status).toBe(401);

    const bobView = await bob.agent.get(`/api/v1/uploads/${pdfAssetId}`);
    expect(bobView.status).toBe(403);

    const aliceView = await alice.agent.get(`/api/v1/uploads/${pdfAssetId}`);
    expect(aliceView.status).toBe(200);
    expect(aliceView.headers['content-type']).toContain('application/pdf');

    // Change visibility to PUBLIC -> now public visitor can inspect the proof
    const patchRes = await alice.agent
      .patch(`/api/v1/member/achievements/${achRes.body.data.achievement.id}`)
      .set('x-csrf-token', alice.csrf)
      .send({ visibility: 'PUBLIC' });
    expect(patchRes.status).toBe(200);

    const publicView = await request(app).get(`/api/v1/uploads/${pdfAssetId}`);
    expect(publicView.status).toBe(200);
  });

  it('enforces achievement CRUD, ownership isolation, and profile showcase visibility rules', async () => {
    const admin = await seedUser('ADMIN', 'admin@bit.edu');
    const aliceUser = await seedUser('MEMBER', 'alice@bit.edu', { name: 'Alice Achiever' });
    await seedUser('MEMBER', 'bob@bit.edu', { name: 'Bob Viewer' });
    const event = await seedPublishedEvent(admin.id);

    const alice = await loginAs('alice@bit.edu');
    const bob = await loginAs('bob@bit.edu');

    // Create PUBLIC, MEMBER, and PRIVATE achievements for Alice
    const pubAch = await alice.agent
      .post('/api/v1/member/achievements')
      .set('x-csrf-token', alice.csrf)
      .send({
        title: 'National Cloud Champion',
        category: 'HACKATHON',
        eventName: event.title,
        organizer: 'BIT Cloud Guild',
        achievementDate: '2026-09-15',
        level: 'WINNER',
        visibility: 'PUBLIC',
        eventId: event.id,
      });
    expect(pubAch.status).toBe(201);

    const memberAch = await alice.agent
      .post('/api/v1/member/achievements')
      .set('x-csrf-token', alice.csrf)
      .send({
        title: 'AWS Certified Developer',
        category: 'CERTIFICATION',
        eventName: 'AWS Academy',
        achievementDate: '2026-08-01',
        level: 'CERTIFIED',
        visibility: 'MEMBER',
      });
    expect(memberAch.status).toBe(201);

    const privAch = await alice.agent
      .post('/api/v1/member/achievements')
      .set('x-csrf-token', alice.csrf)
      .send({
        title: 'Personal Milestone Draft',
        category: 'WORKSHOP',
        eventName: 'Internal Systems Lab',
        achievementDate: '2026-07-01',
        level: 'PARTICIPATION',
        visibility: 'PRIVATE',
      });
    expect(privAch.status).toBe(201);

    // Bob cannot view, update, or delete Alice's achievement
    expect(
      (await bob.agent.get(`/api/v1/member/achievements/${privAch.body.data.achievement.id}`))
        .status,
    ).toBe(403);
    expect(
      (
        await bob.agent
          .patch(`/api/v1/member/achievements/${pubAch.body.data.achievement.id}`)
          .set('x-csrf-token', bob.csrf)
          .send({ title: 'Tampered' })
      ).status,
    ).toBe(403);
    expect(
      (
        await bob.agent
          .delete(`/api/v1/member/achievements/${pubAch.body.data.achievement.id}`)
          .set('x-csrf-token', bob.csrf)
      ).status,
    ).toBe(403);

    // Showcase visibility filtering without private fields (no email)
    const anonShowcase = await request(app).get(`/api/v1/members/${aliceUser.id}/showcase`);
    expect(anonShowcase.status).toBe(200);
    expect(anonShowcase.body.data.profile.email).toBeUndefined();
    expect(anonShowcase.body.data.profile.achievements).toHaveLength(1);
    expect(anonShowcase.body.data.profile.achievements[0].title).toBe('National Cloud Champion');

    const bobShowcase = await bob.agent.get(`/api/v1/members/${aliceUser.id}/showcase`);
    expect(bobShowcase.status).toBe(200);
    expect(bobShowcase.body.data.profile.achievements).toHaveLength(2);

    const aliceShowcase = await alice.agent.get(`/api/v1/members/${aliceUser.id}/showcase`);
    expect(aliceShowcase.status).toBe(200);
    expect(aliceShowcase.body.data.profile.achievements).toHaveLength(3);
  });

  it('supports experience creation, draft/published separation, admin moderation, and dashboard integration', async () => {
    const adminUser = await seedUser('ADMIN', 'admin@bit.edu');
    const aliceUser = await seedUser('MEMBER', 'alice@bit.edu', { name: 'Alice Writer' });
    await seedUser('MEMBER', 'bob@bit.edu', { name: 'Bob Reader' });
    const event = await seedPublishedEvent(adminUser.id);

    const admin = await loginAs('admin@bit.edu');
    const alice = await loginAs('alice@bit.edu');
    const bob = await loginAs('bob@bit.edu');

    // Participation record for Alice
    const partRes = await alice.agent
      .post('/api/v1/member/participation')
      .set('x-csrf-token', alice.csrf)
      .send({ eventId: event.id, status: 'COMPLETED', outcome: 'First Runner-Up' });
    expect(partRes.status).toBe(201);
    const partId = partRes.body.data.participation.id as string;

    // Upload valid image for experience
    const imgRes = await alice.agent
      .post('/api/v1/uploads/experience-image')
      .set('x-csrf-token', alice.csrf)
      .attach('file', VALID_PNG_BYTES, { filename: 'team-demo.png', contentType: 'image/png' });
    expect(imgRes.status).toBe(201);
    const imgId = imgRes.body.data.asset.id as string;

    // Create Draft experience (must not be visible publicly or approvable yet)
    const draftRes = await alice.agent
      .post('/api/v1/member/experiences')
      .set('x-csrf-token', alice.csrf)
      .send({
        eventId: event.id,
        title: 'Work In Progress Notes',
        description: 'This draft contains at least twenty characters of early event notes.',
        status: 'DRAFT',
      });
    expect(draftRes.status).toBe(201);
    const draftId = draftRes.body.data.experience.id as string;

    const approveDraft = await admin.agent
      .post(`/api/v1/admin/experiences/${draftId}/approve`)
      .set('x-csrf-token', admin.csrf)
      .send({ note: 'Cannot approve draft' });
    expect(approveDraft.status).toBe(409);

    // Create Published experience (starts as PENDING moderation)
    const pubRes = await alice.agent
      .post('/api/v1/member/experiences')
      .set('x-csrf-token', alice.csrf)
      .send({
        eventId: event.id,
        participationId: partId,
        title: 'Shipping Serverless Microservices Under 24 Hours',
        description:
          'We designed an event-driven queue architecture and presented a live failover demo.',
        whatLearned: 'Database connection pooling under load testing matters.',
        tipsForParticipants: 'Lock your schema two hours before the final pitch.',
        status: 'PUBLISHED',
        imageFileIds: [imgId],
      });
    expect(pubRes.status).toBe(201);
    const expId = pubRes.body.data.experience.id as string;

    // Before admin approval, public feed and public detail must NOT return pending experience
    const feedBefore = await request(app).get('/api/v1/experiences');
    expect(feedBefore.status).toBe(200);
    expect(feedBefore.body.data.items).toHaveLength(0);

    const detailBefore = await request(app).get(`/api/v1/experiences/${expId}`);
    expect(detailBefore.status).toBe(404);

    // Bob cannot access/modify Alice's experience or call admin moderation
    expect((await bob.agent.get(`/api/v1/member/experiences/${expId}`)).status).toBe(403);
    expect(
      (
        await bob.agent
          .post(`/api/v1/admin/experiences/${expId}/approve`)
          .set('x-csrf-token', bob.csrf)
          .send({})
      ).status,
    ).toBe(403);

    // Admin approves -> now visible on public feed & member dashboard summary
    const approveRes = await admin.agent
      .post(`/api/v1/admin/experiences/${expId}/approve`)
      .set('x-csrf-token', admin.csrf)
      .send({ note: 'Helpful technical breakdown.' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.experience.moderationStatus).toBe('APPROVED');

    const feedAfter = await request(app).get(`/api/v1/experiences?eventId=${event.id}`);
    expect(feedAfter.status).toBe(200);
    expect(feedAfter.body.data.items).toHaveLength(1);
    expect(feedAfter.body.data.items[0].author.id).toBe(aliceUser.id);
    expect(feedAfter.body.data.items[0].author.email).toBeUndefined();

    // Dashboard summary reflects Phase 6 integration without breaking Phase 4 counts
    const dashRes = await alice.agent.get('/api/v1/member/dashboard');
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.counts.totalPublishedEvents).toBe(1);
    expect(dashRes.body.data.phase6Summary.publishedExperiences).toBe(1);
    expect(dashRes.body.data.phase6Summary.completedParticipations).toBe(1);

    // Admin removes experience (audit log + notification + hidden from public)
    const removeRes = await admin.agent
      .post(`/api/v1/admin/experiences/${expId}/remove`)
      .set('x-csrf-token', admin.csrf)
      .send({ reason: 'Contains outdated sponsor details.' });
    expect(removeRes.status).toBe(200);
    expect(removeRes.body.data.experience.moderationStatus).toBe('REMOVED');

    const feedRemoved = await request(app).get('/api/v1/experiences');
    expect(feedRemoved.body.data.items).toHaveLength(0);

    const notifs = await alice.agent.get('/api/v1/member/notifications');
    expect(
      notifs.body.data.items.some((n: { type: string }) => n.type === 'EXPERIENCE_REMOVED'),
    ).toBe(true);
  });

  it('aggregates admin analytics accurately with date filtering and RBAC enforcement', async () => {
    const adminUser = await seedUser('ADMIN', 'admin@bit.edu', { name: 'Chief Admin' });
    await seedUser('MEMBER', 'pending@bit.edu', {
      name: 'Pending Member',
      status: 'PENDING_APPROVAL',
    });
    const aliceUser = await seedUser('MEMBER', 'alice@bit.edu', { name: 'Alice Star' });
    const event = await seedPublishedEvent(adminUser.id, 'AI Builders Summit');

    const admin = await loginAs('admin@bit.edu');
    const alice = await loginAs('alice@bit.edu');

    // Member blocked from admin analytics
    expect((await alice.agent.get('/api/v1/admin/analytics')).status).toBe(403);
    expect((await request(app).get('/api/v1/admin/analytics')).status).toBe(401);

    // Invalid date boundary returns 400
    const badRange = await admin.agent.get('/api/v1/admin/analytics?from=2026-12-31&to=2026-01-01');
    expect(badRange.status).toBe(400);

    // Create participation, achievement, and approved experience for Alice
    await alice.agent
      .post('/api/v1/member/participation')
      .set('x-csrf-token', alice.csrf)
      .send({ eventId: event.id, status: 'COMPLETED' });

    await alice.agent.post('/api/v1/member/achievements').set('x-csrf-token', alice.csrf).send({
      title: 'Best AI Solution',
      category: 'HACKATHON',
      eventName: event.title,
      achievementDate: '2026-12-05',
      level: 'WINNER',
      visibility: 'PUBLIC',
      eventId: event.id,
    });

    const expRes = await alice.agent
      .post('/api/v1/member/experiences')
      .set('x-csrf-token', alice.csrf)
      .send({
        eventId: event.id,
        title: 'AI Summit Field Report',
        description: 'Built an inference benchmark across edge hardware accelerators.',
        status: 'PUBLISHED',
      });
    await admin.agent
      .post(`/api/v1/admin/experiences/${expRes.body.data.experience.id}/approve`)
      .set('x-csrf-token', admin.csrf)
      .send({});

    const analyticsRes = await admin.agent.get('/api/v1/admin/analytics');
    expect(analyticsRes.status).toBe(200);
    const analytics = analyticsRes.body.data.analytics;

    expect(analytics.members.total).toBe(3);
    expect(analytics.members.active).toBe(2);
    expect(analytics.members.pendingApproval).toBe(1);
    expect(analytics.events.byStatus.PUBLISHED).toBe(1);
    expect(analytics.participation.total).toBe(1);
    expect(analytics.participation.completionRatePercent).toBe(100);
    expect(analytics.achievements.total).toBe(1);
    expect(analytics.experiences.byModerationStatus.APPROVED).toBe(1);
    expect(analytics.mostActiveMembers[0].userId).toBe(aliceUser.id);
    expect(analytics.mostActiveMembers[0].activityScore).toBeGreaterThan(0);

    // Empty future window distinguishes zero participation vs unavailable (null) completion rate
    const futureRes = await admin.agent.get(
      '/api/v1/admin/analytics?from=2028-01-01&to=2028-06-01',
    );
    expect(futureRes.status).toBe(200);
    expect(futureRes.body.data.analytics.participation.total).toBe(0);
    expect(futureRes.body.data.analytics.participation.completionRatePercent).toBeNull();
  });
});
