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

describe('Phase 2 Public Event Discovery & Admin Event Management Tests', () => {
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

  async function seedUser(role: 'ADMIN' | 'MEMBER', email: string) {
    const passwordHash = await hashPassword('PassWord123');
    return db.user.create({
      data: {
        name: role === 'ADMIN' ? 'Admin User' : 'Member User',
        email,
        passwordHash,
        role,
        status: 'ACTIVE',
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

  function buildValidEventPayload(categoryId: string, overrides: Record<string, unknown> = {}) {
    const now = Date.now();
    return {
      title: 'BIT National Hackathon 2026',
      shortDescription: 'A 24-hour national-level engineering hackathon hosted at BIT.',
      description:
        'Students collaborate in teams to build working prototypes across AI, Web, and Cloud tracks.',
      organiser: 'BIT Coding Club',
      categoryId,
      eligibleYears: [2, 3, 4],
      eligibleDepartments: ['CSE', 'IT'],
      difficultyLevel: 'INTERMEDIATE',
      participationType: 'TEAM',
      minimumTeamSize: 2,
      maximumTeamSize: 4,
      registrationStartDate: new Date(now - 86400_000).toISOString(),
      registrationDeadline: new Date(now + 4 * 86400_000).toISOString(),
      eventStartDate: new Date(now + 10 * 86400_000).toISOString(),
      eventEndDate: new Date(now + 11 * 86400_000).toISOString(),
      registrationUrl: 'https://bit.edu/hack2026/register',
      mode: 'HYBRID',
      venue: 'Main Auditorium',
      featured: true,
      status: 'DRAFT',
      ...overrides,
    };
  }

  it('rejects unauthenticated and non-admin attempts to manage events or categories', async () => {
    await seedUser('MEMBER', 'member@bit.edu');
    const cats = await getDefaultCategories();
    expect(cats.length).toBe(10);

    const unauth = await request(app)
      .post('/api/v1/admin/events')
      .send(buildValidEventPayload(cats[0]!.id));
    expect(unauth.status).toBe(401);

    const { agent, csrf } = await loginAs('member@bit.edu');
    const memberCreate = await agent
      .post('/api/v1/admin/events')
      .set('x-csrf-token', csrf)
      .send(buildValidEventPayload(cats[0]!.id));
    expect(memberCreate.status).toBe(403);

    const memberCat = await agent
      .post('/api/v1/admin/events/categories')
      .set('x-csrf-token', csrf)
      .send({ name: 'Custom Track' });
    expect(memberCat.status).toBe(403);
  });

  it('creates draft, edits, publishes, unpublishes, archives, restores, and deletes with safeguards', async () => {
    await seedUser('ADMIN', 'admin@bit.edu');
    const cats = await getDefaultCategories();
    const { agent, csrf } = await loginAs('admin@bit.edu');

    // Create as DRAFT
    const createRes = await agent
      .post('/api/v1/admin/events')
      .set('x-csrf-token', csrf)
      .send(buildValidEventPayload(cats[0]!.id, { status: 'DRAFT' }));
    expect(createRes.status).toBe(201);
    const eventId = createRes.body.data.event.id as string;
    const slug = createRes.body.data.event.slug as string;
    expect(createRes.body.data.event.status).toBe('DRAFT');

    // Draft is invisible to public list & slug lookup
    const publicListDraft = await request(app).get('/api/v1/events');
    expect(publicListDraft.body.data.items).toHaveLength(0);
    const publicDetailDraft = await request(app).get(`/api/v1/events/${slug}`);
    expect(publicDetailDraft.status).toBe(404);

    // Edit event
    const { status: _ignoredStatus, ...editBody } = buildValidEventPayload(cats[0]!.id, {
      title: 'BIT National Hackathon 2026 Updated',
      prizeInformation: 'INR 1,00,000 Pool',
    });
    const editRes = await agent
      .patch(`/api/v1/admin/events/${eventId}`)
      .set('x-csrf-token', csrf)
      .send(editBody);
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.event.title).toBe('BIT National Hackathon 2026 Updated');

    // Publish
    const publishRes = await agent
      .patch(`/api/v1/admin/events/${eventId}/publish`)
      .set('x-csrf-token', csrf)
      .send({});
    expect(publishRes.status).toBe(200);
    expect(publishRes.body.data.event.status).toBe('PUBLISHED');

    // Now visible publicly + in featured
    const publicList = await request(app).get('/api/v1/events');
    expect(publicList.body.data.items).toHaveLength(1);
    const publicDetail = await request(app).get(`/api/v1/events/${slug}`);
    expect(publicDetail.status).toBe(200);
    expect(publicDetail.body.data.event.prizeInformation).toBe('INR 1,00,000 Pool');

    const featuredRes = await request(app).get('/api/v1/events/featured');
    expect(featuredRes.body.data.items).toHaveLength(1);

    // Safeguard: cannot delete PUBLISHED directly
    const deletePublished = await agent
      .delete(`/api/v1/admin/events/${eventId}`)
      .set('x-csrf-token', csrf);
    expect(deletePublished.status).toBe(409);

    // Unpublish back to DRAFT -> hidden publicly again
    const unpubRes = await agent
      .patch(`/api/v1/admin/events/${eventId}/unpublish`)
      .set('x-csrf-token', csrf)
      .send({});
    expect(unpubRes.status).toBe(200);
    expect(unpubRes.body.data.event.status).toBe('DRAFT');
    expect((await request(app).get('/api/v1/events')).body.data.items).toHaveLength(0);

    // Publish then Archive -> hidden from public & upcoming
    await agent.patch(`/api/v1/admin/events/${eventId}/publish`).set('x-csrf-token', csrf).send({});
    const archiveRes = await agent
      .patch(`/api/v1/admin/events/${eventId}/archive`)
      .set('x-csrf-token', csrf)
      .send({});
    expect(archiveRes.status).toBe(200);
    expect(archiveRes.body.data.event.status).toBe('ARCHIVED');
    expect((await request(app).get('/api/v1/events')).body.data.items).toHaveLength(0);
    expect((await request(app).get(`/api/v1/events/${slug}`)).status).toBe(404);

    // Restore archived event to DRAFT, then delete
    const restoreRes = await agent
      .patch(`/api/v1/admin/events/${eventId}/restore`)
      .set('x-csrf-token', csrf)
      .send({});
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.data.event.status).toBe('DRAFT');

    const deleteDraft = await agent
      .delete(`/api/v1/admin/events/${eventId}`)
      .set('x-csrf-token', csrf);
    expect(deleteDraft.status).toBe(200);
  });

  it('enforces slug uniqueness and validates invalid event inputs', async () => {
    await seedUser('ADMIN', 'admin@bit.edu');
    const cats = await getDefaultCategories();
    const { agent, csrf } = await loginAs('admin@bit.edu');

    // Auto-slug deduplication on duplicate title
    const first = await agent
      .post('/api/v1/admin/events')
      .set('x-csrf-token', csrf)
      .send(buildValidEventPayload(cats[0]!.id, { title: 'Code Sprint' }));
    expect(first.status).toBe(201);
    expect(first.body.data.event.slug).toBe('code-sprint');

    const second = await agent
      .post('/api/v1/admin/events')
      .set('x-csrf-token', csrf)
      .send(buildValidEventPayload(cats[0]!.id, { title: 'Code Sprint' }));
    expect(second.status).toBe(201);
    expect(second.body.data.event.slug).toBe('code-sprint-2');

    // Explicit duplicate custom slug rejected with 409
    const customDup = await agent
      .post('/api/v1/admin/events')
      .set('x-csrf-token', csrf)
      .send(buildValidEventPayload(cats[0]!.id, { title: 'Other', slug: 'code-sprint' }));
    expect(customDup.status).toBe(409);
    expect(customDup.body.error.code).toBe('SLUG_ALREADY_EXISTS');

    // Invalid payload rejected with 400
    const invalid = await agent.post('/api/v1/admin/events').set('x-csrf-token', csrf).send({
      title: 'Hi',
      shortDescription: 'Too short',
      description: 'Too short',
      organiser: 'A',
      categoryId: cats[0]!.id,
      minimumTeamSize: 5,
      maximumTeamSize: 2,
      registrationUrl: 'javascript:alert(1)',
    });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('supports server-side search, category/mode/difficulty/year/participation filters, and pagination', async () => {
    await seedUser('ADMIN', 'admin@bit.edu');
    const cats = await getDefaultCategories();
    const hackathonCat = cats.find((c) => c.slug === 'hackathons')!;
    const workshopCat = cats.find((c) => c.slug === 'workshops')!;
    const { agent, csrf } = await loginAs('admin@bit.edu');

    await agent
      .post('/api/v1/admin/events')
      .set('x-csrf-token', csrf)
      .send(
        buildValidEventPayload(hackathonCat.id, {
          title: 'AI Innovation Hack',
          organiser: 'ACM Student Chapter',
          mode: 'OFFLINE',
          difficultyLevel: 'ADVANCED',
          eligibleYears: [3, 4],
          participationType: 'TEAM',
          status: 'PUBLISHED',
        }),
      );

    await agent
      .post('/api/v1/admin/events')
      .set('x-csrf-token', csrf)
      .send(
        buildValidEventPayload(workshopCat.id, {
          title: 'Docker & Kubernetes Bootcamp',
          organiser: 'Cloud Native BIT',
          mode: 'ONLINE',
          difficultyLevel: 'BEGINNER',
          eligibleYears: [1, 2],
          participationType: 'INDIVIDUAL',
          minimumTeamSize: null,
          maximumTeamSize: null,
          status: 'PUBLISHED',
        }),
      );

    await agent
      .post('/api/v1/admin/events')
      .set('x-csrf-token', csrf)
      .send(
        buildValidEventPayload(workshopCat.id, {
          title: 'Secret Draft Workshop',
          status: 'DRAFT',
        }),
      );

    // Search by organiser
    const byOrganiser = await request(app).get('/api/v1/events?search=ACM');
    expect(byOrganiser.body.data.items).toHaveLength(1);
    expect(byOrganiser.body.data.items[0].title).toBe('AI Innovation Hack');

    // Category filter by slug
    const byCategory = await request(app).get('/api/v1/events?category=workshops');
    expect(byCategory.body.data.items).toHaveLength(1);
    expect(byCategory.body.data.items[0].title).toBe('Docker & Kubernetes Bootcamp');

    // Mode + difficulty + eligibleYear + participationType
    const multiFilter = await request(app).get(
      '/api/v1/events?mode=ONLINE&difficulty=BEGINNER&eligibleYear=1&participationType=INDIVIDUAL',
    );
    expect(multiFilter.body.data.items).toHaveLength(1);

    // Pagination
    const page1 = await request(app).get('/api/v1/events?page=1&pageSize=1');
    expect(page1.body.data.items).toHaveLength(1);
    expect(page1.body.data.pagination.totalItems).toBe(2);
    expect(page1.body.data.pagination.totalPages).toBe(2);

    const page2 = await request(app).get('/api/v1/events?page=2&pageSize=1');
    expect(page2.body.data.items).toHaveLength(1);
  });

  it('allows admins to manage categories and blocks deleting categories in use', async () => {
    await seedUser('ADMIN', 'admin@bit.edu');
    const { agent, csrf } = await loginAs('admin@bit.edu');

    const createdCat = await agent
      .post('/api/v1/admin/events/categories')
      .set('x-csrf-token', csrf)
      .send({ name: 'Robotics & IoT', description: 'Embedded and robotics events' });
    expect(createdCat.status).toBe(201);
    const catId = createdCat.body.data.category.id as string;

    await agent
      .post('/api/v1/admin/events')
      .set('x-csrf-token', csrf)
      .send(buildValidEventPayload(catId));

    const blockedDelete = await agent
      .delete(`/api/v1/admin/events/categories/${catId}`)
      .set('x-csrf-token', csrf);
    expect(blockedDelete.status).toBe(409);
    expect(blockedDelete.body.error.code).toBe('CATEGORY_IN_USE');
  });
});
