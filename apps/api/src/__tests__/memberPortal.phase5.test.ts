import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import type { EmailService } from '../services/email.service.js';
import { runDeadlineReminderJob } from '../services/reminderScheduler.service.js';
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

describe('Phase 5 Notifications, Teams & Participation Integration Tests', () => {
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
    opts: {
      name?: string;
      department?: string;
      yearOfStudy?: number;
      interests?: string[];
      skills?: string[];
    } = {},
  ) {
    const passwordHash = await hashPassword('PassWord123');
    return db.user.create({
      data: {
        name: opts.name ?? (role === 'ADMIN' ? 'Lead Admin' : 'Campus Member'),
        email,
        passwordHash,
        role,
        status: 'ACTIVE',
        createdVia: 'ADMIN_CREATED',
        profile: {
          create: {
            department: opts.department ?? 'CSE',
            yearOfStudy: opts.yearOfStudy ?? 3,
            skills: opts.skills ?? ['TypeScript', 'React'],
            interests: opts.interests ?? [],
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
        title: 'BIT National Team Hackathon 2026',
        shortDescription: 'A 24-hour team engineering hackathon at BIT campus.',
        description: 'Build cloud and AI prototypes across 24 hours in teams of 2 to 4.',
        organiser: 'BIT ACM Chapter',
        categoryId,
        eligibleYears: [2, 3, 4],
        eligibleDepartments: ['CSE', 'IT'],
        participationType: 'TEAM',
        minimumTeamSize: 2,
        maximumTeamSize: 3,
        registrationDeadline: new Date(now + 2 * 86400_000).toISOString(),
        eventStartDate: new Date(now + 5 * 86400_000).toISOString(),
        eventEndDate: new Date(now + 6 * 86400_000).toISOString(),
        registrationUrl: 'https://bit.edu/team-hack',
        mode: 'HYBRID',
        status: 'PUBLISHED',
        ...overrides,
      });
    return res.body.data.event as { id: string; title: string; slug: string };
  }

  it('enforces authentication and RBAC across notifications, teams, and participation endpoints', async () => {
    await seedUser('ADMIN', 'admin@bit.edu');
    await seedUser('MEMBER', 'member@bit.edu');

    // Public visitors blocked with 401
    expect((await request(app).get('/api/v1/member/notifications')).status).toBe(401);
    expect((await request(app).get('/api/v1/member/notifications/unread-count')).status).toBe(401);
    expect((await request(app).get('/api/v1/member/teams')).status).toBe(401);
    expect((await request(app).get('/api/v1/member/teams/discover')).status).toBe(401);
    expect((await request(app).get('/api/v1/member/participation')).status).toBe(401);
    expect((await request(app).get('/api/v1/admin/participation')).status).toBe(401);
    expect((await request(app).get('/api/v1/admin/participation/summary')).status).toBe(401);

    // Member blocked from admin participation & reminder runner with 403
    const member = await loginAs('member@bit.edu');
    expect((await member.agent.get('/api/v1/admin/participation')).status).toBe(403);
    expect((await member.agent.get('/api/v1/admin/participation/summary')).status).toBe(403);
    expect(
      (
        await member.agent
          .post('/api/v1/admin/notifications/run-reminders')
          .set('x-csrf-token', member.csrf)
          .send({})
      ).status,
    ).toBe(403);
  });

  it('delivers relevant notifications, isolates member inboxes, and runs idempotent deadline reminders', async () => {
    await seedUser('ADMIN', 'admin@bit.edu');
    await seedUser('MEMBER', 'alice@bit.edu', {
      name: 'Alice',
      department: 'CSE',
      yearOfStudy: 3,
      interests: ['Hackathons'],
    });
    // Year 1 Mech student should NOT receive notification for Year 2-4 CSE/IT event
    await seedUser('MEMBER', 'bob@bit.edu', {
      name: 'Bob',
      department: 'MECH',
      yearOfStudy: 1,
      interests: ['Robotics'],
    });

    const admin = await loginAs('admin@bit.edu');
    const alice = await loginAs('alice@bit.edu');
    const bob = await loginAs('bob@bit.edu');
    const cats = await getDefaultCategories();

    const event = await createEventViaApi(admin, cats[0]!.id, {
      title: 'BIT Hackathon Closing Soon',
      registrationDeadline: new Date(Date.now() + 2 * 86400_000).toISOString(),
      eventStartDate: new Date(Date.now() + 12 * 3600_000).toISOString(),
      eventEndDate: new Date(Date.now() + 36 * 3600_000).toISOString(),
    });

    // Draft event should NEVER generate reminders
    await createEventViaApi(admin, cats[0]!.id, {
      title: 'Draft Event No Reminder',
      status: 'DRAFT',
      registrationDeadline: new Date(Date.now() + 2 * 86400_000).toISOString(),
    });

    // Alice received NEW_EVENT_PUBLISHED, Bob did not
    const aliceUnread = await alice.agent.get('/api/v1/member/notifications/unread-count');
    expect(aliceUnread.body.data.unreadCount).toBe(1);
    const bobUnread = await bob.agent.get('/api/v1/member/notifications/unread-count');
    expect(bobUnread.body.data.unreadCount).toBe(0);

    // Alice saves the event, then scheduler runs twice -> reminder created once (3d window + 24h start), no duplicates
    await alice.agent
      .post(`/api/v1/member/saved-events/${event.id}`)
      .set('x-csrf-token', alice.csrf)
      .send({});

    const firstRun = await runDeadlineReminderJob(db);
    expect(firstRun.acquiredLock).toBe(true);
    expect(firstRun.remindersCreated).toBe(2);

    const secondRun = await runDeadlineReminderJob(db);
    expect(secondRun.acquiredLock).toBe(true);
    expect(secondRun.remindersCreated).toBe(0);
    expect(secondRun.skippedDuplicates).toBe(2);

    // Concurrent lock prevention test
    await db.schedulerLock.update({
      where: { jobName: 'deadline_reminders' },
      data: {
        lockedBy: 'other-api-instance',
        lockedUntil: new Date(Date.now() + 60_000),
      },
    });
    const lockedRun = await runDeadlineReminderJob(db, { instanceId: 'this-instance' });
    expect(lockedRun.acquiredLock).toBe(false);

    // Alice reads & dismisses her notification; Bob cannot read or delete Alice's notification
    const aliceList = await alice.agent.get('/api/v1/member/notifications');
    expect(aliceList.status).toBe(200);
    expect(aliceList.body.data.items).toHaveLength(3);
    const targetNotifId = aliceList.body.data.items[0].id as string;

    const bobMarkRead = await bob.agent
      .patch(`/api/v1/member/notifications/${targetNotifId}/read`)
      .set('x-csrf-token', bob.csrf)
      .send({});
    expect(bobMarkRead.status).toBe(403);

    const bobDelete = await bob.agent
      .delete(`/api/v1/member/notifications/${targetNotifId}`)
      .set('x-csrf-token', bob.csrf);
    expect(bobDelete.status).toBe(403);

    const aliceMarkRead = await alice.agent
      .patch(`/api/v1/member/notifications/${targetNotifId}/read`)
      .set('x-csrf-token', alice.csrf)
      .send({});
    expect(aliceMarkRead.status).toBe(200);
    expect(aliceMarkRead.body.data.notification.isRead).toBe(true);

    const aliceMarkAll = await alice.agent
      .patch('/api/v1/member/notifications/read-all')
      .set('x-csrf-token', alice.csrf)
      .send({});
    expect(aliceMarkAll.status).toBe(200);
    expect(
      (await alice.agent.get('/api/v1/member/notifications/unread-count')).body.data.unreadCount,
    ).toBe(0);

    // Admin manual reminder trigger endpoint works
    const adminRun = await admin.agent
      .post('/api/v1/admin/notifications/run-reminders')
      .set('x-csrf-token', admin.csrf)
      .send({});
    expect(adminRun.status).toBe(200);
  });

  it('enforces team creation rules, privacy, join request concurrency/capacity, leadership transfer, and disband', async () => {
    await seedUser('ADMIN', 'admin@bit.edu');
    const aliceUser = await seedUser('MEMBER', 'alice@bit.edu', {
      name: 'Alice',
      department: 'CSE',
      yearOfStudy: 3,
    });
    const bobUser = await seedUser('MEMBER', 'bob@bit.edu', {
      name: 'Bob',
      department: 'CSE',
      yearOfStudy: 3,
    });
    const carolUser = await seedUser('MEMBER', 'carol@bit.edu', {
      name: 'Carol',
      department: 'IT',
      yearOfStudy: 2,
    });
    await seedUser('MEMBER', 'mech1@bit.edu', {
      name: 'Mech Y1',
      department: 'MECH',
      yearOfStudy: 1,
    });

    const admin = await loginAs('admin@bit.edu');
    const alice = await loginAs('alice@bit.edu');
    const bob = await loginAs('bob@bit.edu');
    const carol = await loginAs('carol@bit.edu');
    const mech1 = await loginAs('mech1@bit.edu');
    const cats = await getDefaultCategories();

    const teamEvent = await createEventViaApi(admin, cats[0]!.id, {
      title: 'Team Event Cap 2',
      participationType: 'TEAM',
      minimumTeamSize: 2,
      maximumTeamSize: 2,
    });
    const soloEvent = await createEventViaApi(admin, cats[0]!.id, {
      title: 'Solo Coding Contest',
      participationType: 'INDIVIDUAL',
      minimumTeamSize: null,
      maximumTeamSize: null,
    });

    // Cannot create team for INDIVIDUAL-only event
    const soloTeamRes = await alice.agent
      .post('/api/v1/member/teams')
      .set('x-csrf-token', alice.csrf)
      .send({
        eventId: soloEvent.id,
        name: 'Forbidden Solo Team',
        description: 'Should fail on individual event.',
        requiredSkills: ['JS'],
        maxMembers: 2,
      });
    expect(soloTeamRes.status).toBe(409);

    // Ineligible cohort member cannot create team
    const ineligibleRes = await mech1.agent
      .post('/api/v1/member/teams')
      .set('x-csrf-token', mech1.csrf)
      .send({
        eventId: teamEvent.id,
        name: 'Mech Team',
        description: 'Ineligible year and department.',
        requiredSkills: ['CAD'],
        maxMembers: 2,
      });
    expect(ineligibleRes.status).toBe(403);

    // Capacity exceeding event maximumTeamSize rejected
    const oversizedRes = await alice.agent
      .post('/api/v1/member/teams')
      .set('x-csrf-token', alice.csrf)
      .send({
        eventId: teamEvent.id,
        name: 'Too Big Team',
        description: 'Exceeds max size of 2.',
        requiredSkills: ['TS'],
        maxMembers: 4,
      });
    expect(oversizedRes.status).toBe(400);

    // Valid team creation with private collaboration note
    const createRes = await alice.agent
      .post('/api/v1/member/teams')
      .set('x-csrf-token', alice.csrf)
      .send({
        eventId: teamEvent.id,
        name: 'Alpha Squad',
        description: 'Building an open-source campus platform.',
        requiredSkills: ['TypeScript', 'Postgres'],
        maxMembers: 2,
        collaborationNote: 'Private Discord: https://discord.gg/secret',
      });
    expect(createRes.status).toBe(201);
    const teamId = createRes.body.data.team.id as string;
    expect(createRes.body.data.team.collaborationNote).toBe(
      'Private Discord: https://discord.gg/secret',
    );

    // Duplicate team for same event by same leader blocked
    const dupTeamRes = await alice.agent
      .post('/api/v1/member/teams')
      .set('x-csrf-token', alice.csrf)
      .send({
        eventId: teamEvent.id,
        name: 'Alpha Squad 2',
        description: 'Second team attempt.',
        requiredSkills: ['TS'],
        maxMembers: 2,
      });
    expect(dupTeamRes.status).toBe(409);

    // Discovery hides private collaborationNote from non-members
    const discoverRes = await bob.agent.get(
      '/api/v1/member/teams/discover?skill=TypeScript&hasOpenPositions=true',
    );
    expect(discoverRes.status).toBe(200);
    expect(discoverRes.body.data.items).toHaveLength(1);
    expect(discoverRes.body.data.items[0].collaborationNote).toBeNull();

    // Non-member detail also hides collaborationNote
    const bobDetailBefore = await bob.agent.get(`/api/v1/member/teams/${teamId}`);
    expect(bobDetailBefore.body.data.team.collaborationNote).toBeNull();

    // Bob & Carol submit join requests; Bob duplicate pending blocked
    const bobJoin = await bob.agent
      .post(`/api/v1/member/teams/${teamId}/join-requests`)
      .set('x-csrf-token', bob.csrf)
      .send({ message: 'Strong backend skills!' });
    expect(bobJoin.status).toBe(201);
    const bobReqId = bobJoin.body.data.joinRequest.id as string;

    const bobDupJoin = await bob.agent
      .post(`/api/v1/member/teams/${teamId}/join-requests`)
      .set('x-csrf-token', bob.csrf)
      .send({});
    expect(bobDupJoin.status).toBe(409);

    const carolJoin = await carol.agent
      .post(`/api/v1/member/teams/${teamId}/join-requests`)
      .set('x-csrf-token', carol.csrf)
      .send({ message: 'Frontend specialist!' });
    expect(carolJoin.status).toBe(201);
    const carolReqId = carolJoin.body.data.joinRequest.id as string;

    // Non-leader cannot view or approve requests
    expect((await bob.agent.get(`/api/v1/member/teams/${teamId}/join-requests`)).status).toBe(403);
    expect(
      (
        await carol.agent
          .post(`/api/v1/member/teams/${teamId}/join-requests/${bobReqId}/approve`)
          .set('x-csrf-token', carol.csrf)
          .send({})
      ).status,
    ).toBe(403);

    // Concurrent approval race: maxMembers is 2 (Alice + 1 spot) -> only ONE approval succeeds!
    const [r1, r2] = await Promise.all([
      alice.agent
        .post(`/api/v1/member/teams/${teamId}/join-requests/${bobReqId}/approve`)
        .set('x-csrf-token', alice.csrf)
        .send({}),
      alice.agent
        .post(`/api/v1/member/teams/${teamId}/join-requests/${carolReqId}/approve`)
        .set('x-csrf-token', alice.csrf)
        .send({}),
    ]);
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 409]);

    // Ensure final team member count never exceeds maxMembers (2)
    const teamDetailNow = await alice.agent.get(`/api/v1/member/teams/${teamId}`);
    expect(teamDetailNow.body.data.team.currentMemberCount).toBe(2);
    expect(teamDetailNow.body.data.team.status).toBe('CLOSED');

    const acceptedMember = r1.status === 200 ? bobUser : carolUser;
    const acceptedClient = r1.status === 200 ? bob : carol;

    // Accepted member can now see private collaborationNote
    const acceptedDetail = await acceptedClient.agent.get(`/api/v1/member/teams/${teamId}`);
    expect(acceptedDetail.body.data.team.collaborationNote).toBe(
      'Private Discord: https://discord.gg/secret',
    );

    // Leadership protection: Alice cannot leave while acceptedMember remains
    const leaveBlocked = await alice.agent
      .post(`/api/v1/member/teams/${teamId}/leave`)
      .set('x-csrf-token', alice.csrf)
      .send({});
    expect(leaveBlocked.status).toBe(409);
    expect(leaveBlocked.body.error.code).toBe('LEADERSHIP_TRANSFER_REQUIRED');

    // Alice transfers leadership to acceptedMember, then leaves cleanly
    const transferRes = await alice.agent
      .post(`/api/v1/member/teams/${teamId}/transfer-leadership`)
      .set('x-csrf-token', alice.csrf)
      .send({ newLeaderUserId: acceptedMember.id });
    expect(transferRes.status).toBe(200);
    expect(transferRes.body.data.team.leaderId).toBe(acceptedMember.id);

    const aliceLeave = await alice.agent
      .post(`/api/v1/member/teams/${teamId}/leave`)
      .set('x-csrf-token', alice.csrf)
      .send({});
    expect(aliceLeave.status).toBe(200);

    // New leader disbands team -> 404 on subsequent lookup
    const disbandRes = await acceptedClient.agent
      .delete(`/api/v1/member/teams/${teamId}`)
      .set('x-csrf-token', acceptedClient.csrf);
    expect(disbandRes.status).toBe(200);
    expect((await acceptedClient.agent.get(`/api/v1/member/teams/${teamId}`)).status).toBe(404);
    expect(aliceUser.id).toBeTruthy();
  });

  it('tracks member participation with isolation, team validation, and audited admin overview/corrections', async () => {
    await seedUser('ADMIN', 'admin@bit.edu');
    await seedUser('MEMBER', 'alice@bit.edu', { name: 'Alice' });
    await seedUser('MEMBER', 'bob@bit.edu', { name: 'Bob' });

    const admin = await loginAs('admin@bit.edu');
    const alice = await loginAs('alice@bit.edu');
    const bob = await loginAs('bob@bit.edu');
    const cats = await getDefaultCategories();

    const teamEvent = await createEventViaApi(admin, cats[0]!.id, {
      title: 'Participation Hack 2026',
      participationType: 'BOTH',
      minimumTeamSize: 2,
      maximumTeamSize: 4,
    });

    const teamRes = await alice.agent
      .post('/api/v1/member/teams')
      .set('x-csrf-token', alice.csrf)
      .send({
        eventId: teamEvent.id,
        name: 'Alice Builders',
        description: 'Building a prototype.',
        requiredSkills: ['TS'],
        maxMembers: 3,
      });
    const aliceTeamId = teamRes.body.data.team.id as string;

    // Bob cannot associate his participation with Alice's team
    const bobWrongTeam = await bob.agent
      .post('/api/v1/member/participation')
      .set('x-csrf-token', bob.csrf)
      .send({
        eventId: teamEvent.id,
        participationType: 'TEAM',
        teamId: aliceTeamId,
        status: 'REGISTERED',
      });
    expect(bobWrongTeam.status).toBe(403);

    // Alice creates her TEAM participation record with private notes
    const createPart = await alice.agent
      .post('/api/v1/member/participation')
      .set('x-csrf-token', alice.csrf)
      .send({
        eventId: teamEvent.id,
        participationType: 'TEAM',
        teamId: aliceTeamId,
        status: 'REGISTERED',
        notes: 'Private prep checklist',
        outcome: 'Shortlisted',
      });
    expect(createPart.status).toBe(201);
    const partId = createPart.body.data.participation.id as string;

    // Bob cannot read, update, or delete Alice's participation record
    expect((await bob.agent.get(`/api/v1/member/participation/${partId}`)).status).toBe(403);
    expect(
      (
        await bob.agent
          .patch(`/api/v1/member/participation/${partId}`)
          .set('x-csrf-token', bob.csrf)
          .send({ status: 'COMPLETED' })
      ).status,
    ).toBe(403);
    expect(
      (
        await bob.agent
          .delete(`/api/v1/member/participation/${partId}`)
          .set('x-csrf-token', bob.csrf)
      ).status,
    ).toBe(403);

    // Alice updates status to COMPLETED and dashboard reflects it
    const updatePart = await alice.agent
      .patch(`/api/v1/member/participation/${partId}`)
      .set('x-csrf-token', alice.csrf)
      .send({ status: 'COMPLETED', outcome: '1st Runner Up' });
    expect(updatePart.status).toBe(200);

    const aliceDash = await alice.agent.get('/api/v1/member/dashboard');
    expect(aliceDash.body.data.myActivity.participationRecords).toHaveLength(1);
    expect(aliceDash.body.data.myActivity.participationRecords[0].status).toBe('COMPLETED');

    // Admin overview & records omit private notes
    const summaryRes = await admin.agent.get('/api/v1/admin/participation/summary');
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.counts.COMPLETED).toBe(1);
    expect(summaryRes.body.data.topEvents[0].participantCount).toBe(1);

    const adminList = await admin.agent.get('/api/v1/admin/participation');
    expect(adminList.status).toBe(200);
    expect(adminList.body.data.items).toHaveLength(1);
    expect(adminList.body.data.items[0].notes).toBeNull();

    // Admin correction requires reason, writes AuditLog, and notifies Alice
    const corrRes = await admin.agent
      .patch(`/api/v1/admin/participation/${partId}`)
      .set('x-csrf-token', admin.csrf)
      .send({
        outcome: 'Verified 1st Runner Up',
        correctionReason: 'Updated outcome wording per certificate check',
      });
    expect(corrRes.status).toBe(200);
    expect(
      db._state.auditLogs.some(
        (log) => log.action === 'ADMIN_PARTICIPATION_CORRECTED' && log.entityId === partId,
      ),
    ).toBe(true);
  });
});
