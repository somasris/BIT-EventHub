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

describe('Phase 4 Member Dashboard, Saved Events, Suggestions & Calendar API Tests', () => {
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
    status: 'ACTIVE' | 'PENDING_APPROVAL' = 'ACTIVE',
    name?: string,
  ) {
    const passwordHash = await hashPassword('PassWord123');
    return db.user.create({
      data: {
        name: name ?? (role === 'ADMIN' ? 'Lead Admin' : 'Campus Member'),
        email,
        passwordHash,
        role,
        status,
        createdVia: 'ADMIN_CREATED',
        profile: {
          create: { department: 'CSE', yearOfStudy: 3, skills: [], interests: [] },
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

  async function getDefaultCategories() {
    const res = await request(app).get('/api/v1/events/categories');
    return res.body.data.items as Array<{ id: string; name: string; slug: string }>;
  }

  async function createEventViaApi(
    admin: { agent: ReturnType<typeof request.agent>; csrf: string },
    categoryId: string,
    overrides: Record<string, unknown> = {},
  ) {
    const now = Date.now();
    const res = await admin.agent
      .post('/api/v1/admin/events')
      .set('x-csrf-token', admin.csrf)
      .send({
        title: 'BIT Cloud Hackathon 2026',
        shortDescription: 'Annual 24-hour student cloud hackathon at BIT.',
        description: 'Build cloud-native projects in teams across 24 hours with mentors.',
        organiser: 'BIT Cloud Club',
        categoryId,
        participationType: 'TEAM',
        minimumTeamSize: 2,
        maximumTeamSize: 4,
        registrationDeadline: new Date(now + 3 * 86400_000).toISOString(),
        eventStartDate: new Date(now + 10 * 86400_000).toISOString(),
        eventEndDate: new Date(now + 11 * 86400_000).toISOString(),
        registrationUrl: 'https://bit.edu/cloud-hack',
        mode: 'HYBRID',
        status: 'PUBLISHED',
        ...overrides,
      });
    return res.body.data.event as { id: string; title: string; slug: string; status: string };
  }

  it('enforces authentication and RBAC across member and admin suggestion endpoints', async () => {
    await seedUser('ADMIN', 'admin@bit.edu');
    await seedUser('MEMBER', 'member@bit.edu');
    await seedUser('MEMBER', 'pending@bit.edu', 'PENDING_APPROVAL');

    // Public visitors cannot access member or admin endpoints
    expect((await request(app).get('/api/v1/member/dashboard')).status).toBe(401);
    expect((await request(app).get('/api/v1/member/saved-events')).status).toBe(401);
    expect((await request(app).get('/api/v1/member/event-suggestions')).status).toBe(401);
    expect((await request(app).get('/api/v1/member/calendar')).status).toBe(401);
    expect((await request(app).get('/api/v1/admin/event-suggestions')).status).toBe(401);

    // Pending approval user cannot log in or access member endpoints
    const pendingLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'pending@bit.edu', password: 'PassWord123' });
    expect(pendingLogin.status).toBe(403);

    // Active MEMBER cannot access admin suggestion or Phase 3 extraction endpoints
    const member = await loginAs('member@bit.edu');
    const adminListRes = await member.agent.get('/api/v1/admin/event-suggestions');
    expect(adminListRes.status).toBe(403);

    const adminApproveRes = await member.agent
      .post('/api/v1/admin/event-suggestions/fake-id/approve')
      .set('x-csrf-token', member.csrf)
      .send({});
    expect(adminApproveRes.status).toBe(403);

    const extractionRes = await member.agent.get('/api/v1/admin/extractions/status');
    expect(extractionRes.status).toBe(403);
  });

  it('supports saving/unsaving published events, duplicate prevention, archived handling, and member isolation', async () => {
    await seedUser('ADMIN', 'admin@bit.edu');
    await seedUser('MEMBER', 'alice@bit.edu', 'ACTIVE', 'Alice');
    await seedUser('MEMBER', 'bob@bit.edu', 'ACTIVE', 'Bob');

    const admin = await loginAs('admin@bit.edu');
    const cats = await getDefaultCategories();
    const catId = cats[0]!.id;

    const publishedEvent = await createEventViaApi(admin, catId, {
      title: 'Published Robotics Expo',
      status: 'PUBLISHED',
    });
    const draftEvent = await createEventViaApi(admin, catId, {
      title: 'Secret Draft Summit',
      status: 'DRAFT',
    });

    const alice = await loginAs('alice@bit.edu');
    const bob = await loginAs('bob@bit.edu');

    // Cannot save a DRAFT event
    const saveDraftRes = await alice.agent
      .post(`/api/v1/member/saved-events/${draftEvent.id}`)
      .set('x-csrf-token', alice.csrf)
      .send({});
    expect(saveDraftRes.status).toBe(409);
    expect(saveDraftRes.body.error.code).toBe('EVENT_NOT_PUBLISHED');

    // Save published event
    const saveRes = await alice.agent
      .post(`/api/v1/member/saved-events/${publishedEvent.id}`)
      .set('x-csrf-token', alice.csrf)
      .send({});
    expect(saveRes.status).toBe(201);
    expect(saveRes.body.data.savedEvent.eventId).toBe(publishedEvent.id);
    expect(saveRes.body.data.savedEvent.isAvailable).toBe(true);

    // Prevent duplicate bookmark
    const dupRes = await alice.agent
      .post(`/api/v1/member/saved-events/${publishedEvent.id}`)
      .set('x-csrf-token', alice.csrf)
      .send({});
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('ALREADY_SAVED');

    // Member isolation: Bob sees empty saved events and cannot delete Alice's saved event
    const bobSaved = await bob.agent.get('/api/v1/member/saved-events');
    expect(bobSaved.status).toBe(200);
    expect(bobSaved.body.data.items).toHaveLength(0);

    const bobDeleteRes = await bob.agent
      .delete(`/api/v1/member/saved-events/${publishedEvent.id}`)
      .set('x-csrf-token', bob.csrf);
    expect(bobDeleteRes.status).toBe(404);

    // Admin archives the saved event -> Alice still sees it gracefully as unavailable and can remove it
    await admin.agent
      .patch(`/api/v1/admin/events/${publishedEvent.id}/archive`)
      .set('x-csrf-token', admin.csrf)
      .send({});

    const aliceSavedAfterArchive = await alice.agent.get('/api/v1/member/saved-events');
    expect(aliceSavedAfterArchive.status).toBe(200);
    expect(aliceSavedAfterArchive.body.data.items).toHaveLength(1);
    expect(aliceSavedAfterArchive.body.data.items[0].isAvailable).toBe(false);
    expect(aliceSavedAfterArchive.body.data.items[0].event.status).toBe('ARCHIVED');

    // Alice removes archived event
    const aliceDeleteRes = await alice.agent
      .delete(`/api/v1/member/saved-events/${publishedEvent.id}`)
      .set('x-csrf-token', alice.csrf);
    expect(aliceDeleteRes.status).toBe(200);

    const aliceSavedAfterDelete = await alice.agent.get('/api/v1/member/saved-events');
    expect(aliceSavedAfterDelete.body.data.items).toHaveLength(0);
  });

  it('returns accurate member dashboard and calendar data strictly from published events', async () => {
    await seedUser('ADMIN', 'admin@bit.edu');
    await seedUser('MEMBER', 'member@bit.edu');

    const admin = await loginAs('admin@bit.edu');
    const cats = await getDefaultCategories();
    const catId = cats[0]!.id;

    const now = new Date();
    const targetYear = now.getUTCFullYear();
    const targetMonth = now.getUTCMonth() + 1;
    const midMonthStart = new Date(Date.UTC(targetYear, targetMonth - 1, 15, 10, 0, 0));
    const midMonthEnd = new Date(Date.UTC(targetYear, targetMonth - 1, 16, 18, 0, 0));
    const closingSoonDeadline = new Date(Date.now() + 2 * 86400_000);

    const publishedDated = await createEventViaApi(admin, catId, {
      title: 'Published Monthly Hackathon',
      registrationDeadline: closingSoonDeadline.toISOString(),
      eventStartDate: midMonthStart.toISOString(),
      eventEndDate: midMonthEnd.toISOString(),
      status: 'PUBLISHED',
    });

    await createEventViaApi(admin, catId, {
      title: 'Published Undated Seminar',
      registrationStartDate: null,
      registrationDeadline: null,
      eventStartDate: null,
      eventEndDate: null,
      submissionDeadline: null,
      status: 'PUBLISHED',
    });

    await createEventViaApi(admin, catId, {
      title: 'Hidden Draft Monthly Event',
      registrationDeadline: closingSoonDeadline.toISOString(),
      eventStartDate: midMonthStart.toISOString(),
      eventEndDate: midMonthEnd.toISOString(),
      status: 'DRAFT',
    });

    const member = await loginAs('member@bit.edu');

    // Calendar accessible without saving any events first
    const calRes = await member.agent.get(
      `/api/v1/member/calendar?year=${targetYear}&month=${targetMonth}`,
    );
    expect(calRes.status).toBe(200);
    const calTitles = (calRes.body.data.events as Array<{ title: string }>).map((e) => e.title);
    expect(calTitles).toContain('Published Monthly Hackathon');
    expect(calTitles).not.toContain('Hidden Draft Monthly Event');
    expect(calRes.body.data.undatedEventsCount).toBe(1);

    // Save one event and submit one suggestion, then verify dashboard
    await member.agent
      .post(`/api/v1/member/saved-events/${publishedDated.id}`)
      .set('x-csrf-token', member.csrf)
      .send({});

    await member.agent
      .post('/api/v1/member/event-suggestions')
      .set('x-csrf-token', member.csrf)
      .send({ title: 'Campus Cybersecurity CTF' });

    const dashRes = await member.agent.get('/api/v1/member/dashboard');
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.counts).toEqual({
      totalPublishedEvents: 2,
      upcomingEventsCount: 1,
      savedEventsCount: 1,
      closingSoonCount: 1,
      mySuggestionsCount: 1,
      pendingSuggestionsCount: 1,
    });
    expect(dashRes.body.data.closingSoon).toHaveLength(1);
    expect(dashRes.body.data.myActivity.recentSavedEvents).toHaveLength(1);
    expect(dashRes.body.data.myActivity.recentSuggestions).toHaveLength(1);
    expect(dashRes.body.data.myActivity.participationRecords).toEqual([]);
  });

  it('validates suggestion inputs, isolates member history, and converts approved suggestions strictly into DRAFT events', async () => {
    await seedUser('ADMIN', 'admin@bit.edu');
    await seedUser('MEMBER', 'alice@bit.edu', 'ACTIVE', 'Alice');
    await seedUser('MEMBER', 'bob@bit.edu', 'ACTIVE', 'Bob');

    const admin = await loginAs('admin@bit.edu');
    const alice = await loginAs('alice@bit.edu');
    const bob = await loginAs('bob@bit.edu');
    const cats = await getDefaultCategories();

    // Invalid suggestion inputs rejected
    const invalidRes = await alice.agent
      .post('/api/v1/member/event-suggestions')
      .set('x-csrf-token', alice.csrf)
      .send({
        title: 'Hi',
        officialUrl: 'javascript:alert(1)',
      });
    expect(invalidRes.status).toBe(400);

    // Title-only minimal suggestion succeeds with status PENDING
    const minRes = await alice.agent
      .post('/api/v1/member/event-suggestions')
      .set('x-csrf-token', alice.csrf)
      .send({ title: 'Minimal AI Summit 2026' });
    expect(minRes.status).toBe(201);
    expect(minRes.body.data.suggestion.status).toBe('PENDING');
    const sug1Id = minRes.body.data.suggestion.id as string;

    // Second suggestion for rejection flow
    const secondRes = await alice.agent
      .post('/api/v1/member/event-suggestions')
      .set('x-csrf-token', alice.csrf)
      .send({
        title: 'Duplicate Coding Contest',
        organiser: 'External Group',
        categoryId: cats[0]!.id,
      });
    expect(secondRes.status).toBe(201);
    const sug2Id = secondRes.body.data.suggestion.id as string;

    // Member isolation: Bob cannot see Alice's suggestions in list or detail
    const bobList = await bob.agent.get('/api/v1/member/event-suggestions');
    expect(bobList.status).toBe(200);
    expect(bobList.body.data.items).toHaveLength(0);

    const bobDetail = await bob.agent.get(`/api/v1/member/event-suggestions/${sug1Id}`);
    expect(bobDetail.status).toBe(403);

    // Admin views suggestions and edits sug1 before approving
    const adminList = await admin.agent.get('/api/v1/admin/event-suggestions?status=PENDING');
    expect(adminList.status).toBe(200);
    expect(adminList.body.data.counts.PENDING).toBe(2);

    const editRes = await admin.agent
      .patch(`/api/v1/admin/event-suggestions/${sug1Id}`)
      .set('x-csrf-token', admin.csrf)
      .send({
        title: 'BIT Minimal AI Summit 2026',
        organiser: 'BIT AI Club',
        description: 'Hands-on AI symposium with student paper tracks and demos.',
      });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.suggestion.title).toBe('BIT Minimal AI Summit 2026');

    // Admin cannot force auto-publishing when approving
    const forcePublishAttempt = await admin.agent
      .post(`/api/v1/admin/event-suggestions/${sug1Id}/approve`)
      .set('x-csrf-token', admin.csrf)
      .send({ status: 'PUBLISHED' });
    expect(forcePublishAttempt.status).toBe(400);

    // Admin approves sug1 -> strictly creates an unpublished DRAFT event
    const approveRes = await admin.agent
      .post(`/api/v1/admin/event-suggestions/${sug1Id}/approve`)
      .set('x-csrf-token', admin.csrf)
      .send({});
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.suggestion.status).toBe('APPROVED');
    expect(approveRes.body.data.event.status).toBe('DRAFT');
    expect(approveRes.body.data.event.publishedAt).toBeNull();

    const approvedDraftId = approveRes.body.data.event.id as string;

    // Draft event is NOT visible on public discovery or member calendar until explicitly published
    const publicEventsBefore = await request(app).get('/api/v1/events');
    expect(publicEventsBefore.body.data.items).toHaveLength(0);

    // Admin explicitly publishes the draft
    const publishRes = await admin.agent
      .patch(`/api/v1/admin/events/${approvedDraftId}/publish`)
      .set('x-csrf-token', admin.csrf)
      .send({});
    expect(publishRes.status).toBe(200);
    expect(publishRes.body.data.event.status).toBe('PUBLISHED');

    const publicEventsAfter = await request(app).get('/api/v1/events');
    expect(publicEventsAfter.body.data.items).toHaveLength(1);

    // Admin rejects sug2 with optional reason
    const rejectRes = await admin.agent
      .post(`/api/v1/admin/event-suggestions/${sug2Id}/reject`)
      .set('x-csrf-token', admin.csrf)
      .send({ reason: 'Already listed on BIT Event Hub.' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.suggestion.status).toBe('REJECTED');
    expect(rejectRes.body.data.suggestion.adminReason).toBe('Already listed on BIT Event Hub.');

    // Already-reviewed suggestion cannot be approved again
    const reApproveRes = await admin.agent
      .post(`/api/v1/admin/event-suggestions/${sug2Id}/approve`)
      .set('x-csrf-token', admin.csrf)
      .send({});
    expect(reApproveRes.status).toBe(409);

    // Alice sees updated statuses in her suggestion history
    const aliceHistory = await alice.agent.get('/api/v1/member/event-suggestions');
    expect(aliceHistory.status).toBe(200);
    expect(aliceHistory.body.data.items).toHaveLength(2);
  });
});
