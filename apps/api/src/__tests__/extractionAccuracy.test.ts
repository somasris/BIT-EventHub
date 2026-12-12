import type { AiExtractionResponse } from '@bit-event-hub/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import type { AiExtractionProvider } from '../services/ai/aiExtraction.service.js';
import type { EmailService } from '../services/email.service.js';
import { parseFlexibleDate } from '../services/extraction/extractionPostProcessor.js';
import { extractScheduleTablesFromText } from '../services/extraction/scheduleTableParser.js';
import type { OcrProvider } from '../services/extraction/ocrParser.service.js';
import type { UrlFetchDeps } from '../services/extraction/urlFetcher.service.js';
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

describe('Smart Extraction Accuracy, Multiple Rounds & Registration Links Tests', () => {
  let db: ReturnType<typeof createInMemoryDb>;
  let emailService: EmailService;
  let mockAiProvider: AiExtractionProvider;
  let mockOcrProvider: OcrProvider;
  let mockUrlFetchDeps: UrlFetchDeps;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    db = createInMemoryDb();
    emailService = {
      async sendPasswordResetEmail() {
        return { delivered: false, mode: 'unconfigured' };
      },
      async sendAccountSetupEmail() {
        return { delivered: false, mode: 'unconfigured' };
      },
    };
    mockOcrProvider = {
      name: 'mock-ocr',
      async extractTextFromImage() {
        return '';
      },
    };
    mockUrlFetchDeps = {
      lookupFn: vi.fn(async () => [{ address: '93.184.216.34', family: 4 }]),
      fetchFn: vi.fn(),
    };
    mockAiProvider = {
      name: 'mock-accurate-ai',
      isConfigured: true,
      extractFromText: vi.fn(),
    };
    app = createApp({
      db,
      emailService,
      aiProvider: mockAiProvider,
      ocrProvider: mockOcrProvider,
      urlFetchDeps: mockUrlFetchDeps,
      rateLimit: { enabled: false },
    });
  });

  async function loginAdmin() {
    const passwordHash = await hashPassword('Password123!');
    await db.user.create({
      data: {
        name: 'Admin Reviewer',
        email: 'admin@bit.edu',
        passwordHash,
        role: 'ADMIN',
        status: 'ACTIVE',
      },
    });
    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/v1/auth/csrf');
    const csrf1 = csrfRes.body.data.csrfToken as string;
    const loginRes = await agent
      .post('/api/v1/auth/login')
      .set('x-csrf-token', csrf1)
      .send({ email: 'admin@bit.edu', password: 'Password123!' });
    expect(loginRes.status).toBe(200);
    const csrf = extractCookieValue(loginRes.headers['set-cookie'] as string[], 'beh_csrf')!;
    return { agent, csrf };
  }

  it('parses DD/MM/YYYY, written dates, and flags ambiguous numeric dates rather than guessing', () => {
    const dmy = parseFlexibleDate('18/01/2027');
    expect(dmy?.ambiguous).toBe(false);
    expect(dmy?.iso).toBe('2027-01-18T00:00:00.000Z');

    const written = parseFlexibleDate('15 January 2027');
    expect(written?.ambiguous).toBe(false);
    expect(written?.iso).toBe('2027-01-15T00:00:00.000Z');

    // Ambiguous when both day & month <= 12 (05/06/2027)
    const ambiguous = parseFlexibleDate('05/06/2027');
    expect(ambiguous?.ambiguous).toBe(true);
    expect(ambiguous?.iso).toBeNull();
  });

  it('distinguishes multiple rounds, finale date, registration deadline, official URL, and college proof Google Form', async () => {
    const { agent, csrf } = await loginAdmin();

    const aiResponse: AiExtractionResponse = {
      events: [
        {
          data: {
            title: 'National Cloud Ideathon 2027',
            shortDescription: 'Three-stage engineering ideathon hosted with BIT innovation cell.',
            description:
              'Multi-round technical competition with online screening, prototype evaluation, and grand finale.',
            organiser: 'Cloud Foundation India',
            suggestedCategory: 'Hackathons',
            categoryId: null,
            eligibleYears: [2, 3, 4],
            eligibleDepartments: ['CSE', 'IT'],
            eligibilityDescription: null,
            difficultyLevel: 'INTERMEDIATE',
            participationType: 'TEAM',
            minimumTeamSize: 2,
            maximumTeamSize: 4,
            registrationStartDate: '2026-12-20T00:00:00.000Z',
            registrationDeadline: '2027-01-10T18:29:00.000Z',
            eventStartDate: '2027-01-15T04:30:00.000Z',
            eventEndDate: '2027-01-28T12:30:00.000Z',
            submissionDeadline: null,
            resultAnnouncementDate: '2027-02-02T10:00:00.000Z',
            registrationUrl: 'https://unstop.com/hackathons/national-cloud-ideathon-2027',
            officialRegistrationUrl: 'https://unstop.com/hackathons/national-cloud-ideathon-2027',
            collegeProofSubmissionUrl:
              'https://docs.google.com/forms/d/e/college-proof-form/viewform',
            registrationFee: 'Free',
            registrationInstructions:
              'Register on Unstop first, then submit proof via the college form.',
            mode: 'HYBRID',
            venue: 'Main Auditorium',
            prizeInformation: 'INR 1,00,000',
            certificateAvailable: true,
            officialWebsite: 'https://cloudfoundation.org/ideathon',
            contactInformation: 'events@cloudfoundation.org',
            rounds: [
              {
                roundOrder: 2,
                name: 'Round 2 – Prototype Evaluation',
                roundType: 'PROTOTYPE',
                roundDate: '2027-01-20T09:00:00.000Z',
                roundEndDate: null,
                submissionDeadline: '2027-01-19T18:29:00.000Z',
                description: 'Submit working prototype repository.',
                sourceExcerpt:
                  'Round 2 – Prototype Evaluation – 20 January 2027 (submit by 19 January 2027)',
                originalDateText: '20 January 2027',
                isFinale: false,
                needsReview: false,
              },
              {
                roundOrder: 1,
                name: 'Round 1 – Online Screening',
                roundType: 'ONLINE_SCREENING',
                roundDate: '2027-01-15T09:00:00.000Z',
                roundEndDate: null,
                submissionDeadline: '2027-01-14T18:29:00.000Z',
                description: 'Quiz & abstract submission.',
                sourceExcerpt: 'Round 1 – Online Screening – 15 January 2027',
                originalDateText: '15 January 2027',
                isFinale: false,
                needsReview: false,
              },
              {
                roundOrder: 3,
                name: 'Grand Finale',
                roundType: 'FINALE',
                roundDate: '2027-01-28T09:00:00.000Z',
                roundEndDate: null,
                submissionDeadline: null,
                description: 'Final pitch before jury.',
                sourceExcerpt: 'Grand Finale – 28 January 2027',
                originalDateText: '28 January 2027',
                isFinale: true,
                needsReview: false,
              },
            ],
            evidence: [
              {
                field: 'registrationDeadline',
                extractedValue: '2027-01-10T18:29:00.000Z',
                originalText: '10 January 2027',
                sourceExcerpt: 'Last date to register: 10 January 2027',
                status: 'CONFIRMED',
                reason: null,
              },
            ],
            unmappedItems: [],
          },
          uncertainFields: [],
          evidence: [],
          confidence: {},
          notes: 'Extracted all rounds in schedule.',
        },
      ],
    };

    vi.mocked(mockAiProvider.extractFromText).mockResolvedValueOnce(aiResponse);

    const announcement = [
      'National Cloud Ideathon 2027',
      'Registration Opens: 20 December 2026 | Last date to register: 10 January 2027',
      'Round 1 – Online Screening – 15 January 2027 (submission deadline: 14 January 2027)',
      'Round 2 – Prototype Evaluation – 20 January 2027',
      'Grand Finale – 28 January 2027 | Results: 2 February 2027',
      'Official Event Registration Link: https://unstop.com/hackathons/national-cloud-ideathon-2027',
      'Submit Registration Proof (BIT College Google Form): https://docs.google.com/forms/d/e/college-proof-form/viewform',
    ].join('\n');

    const extractRes = await agent
      .post('/api/v1/admin/extractions/text')
      .set('x-csrf-token', csrf)
      .send({ rawText: announcement });

    expect(extractRes.status).toBe(201);
    const extraction = extractRes.body.data.extractions[0];
    expect(extraction.extractedData.officialRegistrationUrl).toBe(
      'https://unstop.com/hackathons/national-cloud-ideathon-2027',
    );
    expect(extraction.extractedData.collegeProofSubmissionUrl).toBe(
      'https://docs.google.com/forms/d/e/college-proof-form/viewform',
    );
    expect(extraction.extractedData.resultAnnouncementDate).toBe('2027-02-02T10:00:00.000Z');
    // Post-processor sorts rounds chronologically by roundOrder
    expect(extraction.extractedData.rounds.map((r: { name: string }) => r.name)).toEqual([
      'Round 1 – Online Screening',
      'Round 2 – Prototype Evaluation',
      'Grand Finale',
    ]);
    expect(extraction.extractedData.rounds[2].isFinale).toBe(true);
    expect(extraction.evidence.length).toBeGreaterThanOrEqual(3);

    // Admin reviews, adjusts a round before saving, and saves as DRAFT
    const cats = (await agent.get('/api/v1/admin/events/categories')).body.data.items as Array<{
      id: string;
    }>;

    const correctedRounds = [
      ...extraction.extractedData.rounds,
      {
        roundOrder: 4,
        name: 'Post-Finale Demo Showcase',
        roundType: 'SHOWCASE',
        roundDate: '2027-01-30T10:00:00.000Z',
        roundEndDate: null,
        submissionDeadline: null,
        description: 'Campus showcase.',
        sourceExcerpt: null,
        originalDateText: null,
        isFinale: false,
      },
    ];

    const saveRes = await agent
      .post(`/api/v1/admin/extractions/${extraction.id}/save-draft`)
      .set('x-csrf-token', csrf)
      .send({
        title: extraction.extractedData.title,
        shortDescription: extraction.extractedData.shortDescription,
        description: extraction.extractedData.description,
        organiser: extraction.extractedData.organiser,
        categoryId: cats[0]!.id,
        registrationStartDate: extraction.extractedData.registrationStartDate,
        registrationDeadline: extraction.extractedData.registrationDeadline,
        eventStartDate: extraction.extractedData.eventStartDate,
        eventEndDate: extraction.extractedData.eventEndDate,
        resultAnnouncementDate: extraction.extractedData.resultAnnouncementDate,
        registrationUrl: extraction.extractedData.officialRegistrationUrl,
        officialRegistrationUrl: extraction.extractedData.officialRegistrationUrl,
        collegeProofSubmissionUrl: extraction.extractedData.collegeProofSubmissionUrl,
        rounds: correctedRounds,
      });

    expect(saveRes.status).toBe(201);
    const savedEvent = saveRes.body.data.event;
    expect(savedEvent.status).toBe('DRAFT');
    expect(savedEvent.officialRegistrationUrl).toBe(
      'https://unstop.com/hackathons/national-cloud-ideathon-2027',
    );
    expect(savedEvent.collegeProofSubmissionUrl).toBe(
      'https://docs.google.com/forms/d/e/college-proof-form/viewform',
    );
    expect(savedEvent.rounds).toHaveLength(4);
    expect(savedEvent.rounds[3].name).toBe('Post-Finale Demo Showcase');

    // Partial PATCH update MUST NOT accidentally clear rounds or proof URL!
    const partialPatch = await agent
      .patch(`/api/v1/admin/events/${savedEvent.id}`)
      .set('x-csrf-token', csrf)
      .send({ prizeInformation: 'INR 1,50,000 Revised Pool' });
    expect(partialPatch.status).toBe(200);
    expect(partialPatch.body.data.event.prizeInformation).toBe('INR 1,50,000 Revised Pool');
    expect(partialPatch.body.data.event.collegeProofSubmissionUrl).toBe(
      'https://docs.google.com/forms/d/e/college-proof-form/viewform',
    );
    expect(partialPatch.body.data.event.rounds).toHaveLength(4);
  });

  it('reclassifies mislabeled college proof Google Forms away from officialRegistrationUrl and retains unclear URLs', async () => {
    const { agent, csrf } = await loginAdmin();

    // Simulate AI wrongly putting college proof form in registrationUrl/officialRegistrationUrl
    const misclassifiedAi: AiExtractionResponse = {
      events: [
        {
          data: {
            title: 'Smart Campus Buildathon 2027',
            shortDescription: 'Inter-college software buildathon with proof tracking.',
            description:
              'Students must upload confirmation details via college proof form after registering.',
            organiser: 'BIT Tech Club',
            suggestedCategory: 'Hackathons',
            categoryId: null,
            eligibleYears: [],
            eligibleDepartments: [],
            eligibilityDescription: null,
            difficultyLevel: null,
            participationType: 'TEAM',
            minimumTeamSize: 2,
            maximumTeamSize: 3,
            registrationStartDate: null,
            registrationDeadline: null,
            eventStartDate: null,
            eventEndDate: null,
            submissionDeadline: null,
            resultAnnouncementDate: null,
            registrationUrl: 'https://docs.google.com/forms/d/e/bit-proof-only/viewform',
            officialRegistrationUrl: 'https://docs.google.com/forms/d/e/bit-proof-only/viewform',
            collegeProofSubmissionUrl: null,
            registrationFee: null,
            registrationInstructions: null,
            mode: 'OFFLINE',
            venue: null,
            prizeInformation: null,
            certificateAvailable: null,
            officialWebsite: null,
            contactInformation: null,
            rounds: [],
            evidence: [],
            unmappedItems: [],
          },
          uncertainFields: [],
          evidence: [],
          confidence: {},
          notes: null,
        },
      ],
    };

    vi.mocked(mockAiProvider.extractFromText).mockResolvedValueOnce(misclassifiedAi);

    const rawText = [
      'Smart Campus Buildathon 2027 scheduled on 05/06/2027 (ambiguous numeric date).',
      'Students attending must submit your registration proof using College Google Form: https://docs.google.com/forms/d/e/bit-proof-only/viewform',
      'See resource: https://example.org/mystery-portal',
    ].join('\n');

    const res = await agent
      .post('/api/v1/admin/extractions/text')
      .set('x-csrf-token', csrf)
      .send({ rawText });

    expect(res.status).toBe(201);
    const extraction = res.body.data.extractions[0];

    // Proof link was moved out of officialRegistrationUrl -> collegeProofSubmissionUrl
    expect(extraction.extractedData.officialRegistrationUrl).toBeNull();
    expect(extraction.extractedData.registrationUrl).toBeNull();
    expect(extraction.extractedData.collegeProofSubmissionUrl).toBe(
      'https://docs.google.com/forms/d/e/bit-proof-only/viewform',
    );
    // Ambiguous 05/06/2027 date and unclear URL are retained in unmappedItems and flagged
    expect(
      extraction.extractedData.unmappedItems.some(
        (u: { kind: string; rawValue: string }) =>
          u.kind === 'URL' && u.rawValue.includes('mystery-portal'),
      ),
    ).toBe(true);
    expect(
      extraction.extractedData.unmappedItems.some(
        (u: { kind: string; rawValue: string }) => u.kind === 'DATE' && u.rawValue === '05/06/2027',
      ),
    ).toBe(true);
    expect(
      extraction.uncertainFields.some(
        (u: { field: string }) => u.field === 'officialRegistrationUrl',
      ),
    ).toBe(true);
  });

  it('extracts plain-text Period | Begins | Ends tables with wrapped period lines, tabs, Opens text, and multiple tables accurately', async () => {
    const sampleEmail = [
      'Schedule:',
      '',
      'Period                         Begins                  Ends',
      '',
      'Registration                   Opens                   30th December 2026',
      '',
      'Round 1 - Idea Submission       Opens                   30th December 2026',
      '',
      'Round 2 - 72-Hour Full',
      'Software Clone Finale           03rd January 2026        06th January 2026',
      '',
      'Result Announcement\t18-01-2026\t18-01-2026',
      '',
      'Official Event Registration Link: https://devfolio.co/software-clone-hack',
      'Submit Registration Proof (BIT Google Form): https://docs.google.com/forms/d/e/clone-proof/viewform',
    ].join('\n');

    const rows = extractScheduleTablesFromText(sampleEmail);
    expect(rows).toHaveLength(4);

    // Example 1: Registration | Opens | 30th December 2026
    expect(rows[0]).toMatchObject({
      period: 'Registration',
      beginsText: 'Opens',
      startDate: null,
      endsText: '30th December 2026',
      endDate: '2026-12-30T00:00:00.000Z',
      scheduleType: 'REGISTRATION',
      needsReview: false,
    });

    // Example 2: Round 1 - Idea Submission | Opens | 30th December 2026
    expect(rows[1]).toMatchObject({
      period: 'Round 1 - Idea Submission',
      beginsText: 'Opens',
      startDate: null,
      endsText: '30th December 2026',
      endDate: '2026-12-30T00:00:00.000Z',
      scheduleType: 'SUBMISSION',
      needsReview: false,
    });

    // Example 3: Multi-line period wrapped across lines, preserving 2026 source year faithfully
    expect(rows[2]).toMatchObject({
      period: 'Round 2 - 72-Hour Full Software Clone Finale',
      beginsText: '03rd January 2026',
      startDate: '2026-01-03T00:00:00.000Z',
      endsText: '06th January 2026',
      endDate: '2026-01-06T00:00:00.000Z',
      scheduleType: 'FINALE',
      needsReview: false,
    });

    // Tab-separated DD-MM-YYYY row
    expect(rows[3]).toMatchObject({
      period: 'Result Announcement',
      startDate: '2026-01-18T00:00:00.000Z',
      endDate: '2026-01-18T00:00:00.000Z',
      scheduleType: 'RESULT',
    });

    // Test end-to-end API pipeline reconciling table rows even if AI omitted rounds
    const { agent, csrf } = await loginAdmin();
    const minimalAiResponse: AiExtractionResponse = {
      events: [
        {
          data: {
            title: '72-Hour Full Software Clone Hackathon',
            shortDescription:
              'Multi-round campus hackathon with idea submission and 72-hour clone finale.',
            description:
              'Build an end-to-end software clone during the 72-hour finale after screening.',
            organiser: 'BIT Innovation Club',
            suggestedCategory: 'Hackathons',
            categoryId: null,
            eligibleYears: [2, 3, 4],
            eligibleDepartments: ['CSE', 'IT'],
            eligibilityDescription: null,
            difficultyLevel: 'INTERMEDIATE',
            participationType: 'TEAM',
            minimumTeamSize: 2,
            maximumTeamSize: 4,
            registrationStartDate: null,
            registrationDeadline: null,
            eventStartDate: null,
            eventEndDate: null,
            submissionDeadline: null,
            resultAnnouncementDate: null,
            registrationUrl: 'https://devfolio.co/software-clone-hack',
            officialRegistrationUrl: 'https://devfolio.co/software-clone-hack',
            collegeProofSubmissionUrl: 'https://docs.google.com/forms/d/e/clone-proof/viewform',
            registrationFee: 'Free',
            registrationInstructions: null,
            mode: 'HYBRID',
            venue: null,
            prizeInformation: null,
            certificateAvailable: null,
            officialWebsite: null,
            contactInformation: null,
            rounds: [],
            scheduleRows: [],
            evidence: [],
            unmappedItems: [],
          },
          uncertainFields: [],
          evidence: [],
          confidence: {},
          notes: null,
        },
      ],
    };

    vi.mocked(mockAiProvider.extractFromText).mockResolvedValueOnce(minimalAiResponse);

    const apiRes = await agent
      .post('/api/v1/admin/extractions/text')
      .set('x-csrf-token', csrf)
      .send({ rawText: sampleEmail });

    expect(apiRes.status).toBe(201);
    const extracted = apiRes.body.data.extractions[0].extractedData;
    expect(extracted.registrationStartDate).toBeNull();
    expect(extracted.registrationDeadline).toBe('2026-12-30T00:00:00.000Z');
    expect(extracted.resultAnnouncementDate).toBe('2026-01-18T00:00:00.000Z');
    expect(extracted.scheduleRows).toHaveLength(4);
    expect(extracted.rounds).toHaveLength(2);
    expect(extracted.rounds[0]).toMatchObject({
      name: 'Round 1 - Idea Submission',
      beginsText: 'Opens',
      roundDate: null,
      submissionDeadline: '2026-12-30T00:00:00.000Z',
    });
    expect(extracted.rounds[1]).toMatchObject({
      name: 'Round 2 - 72-Hour Full Software Clone Finale',
      beginsText: '03rd January 2026',
      endsText: '06th January 2026',
      roundDate: '2026-01-03T00:00:00.000Z',
      roundEndDate: '2026-01-06T00:00:00.000Z',
      isFinale: true,
    });
  });

  it('handles missing columns, multiple schedule tables, and ambiguous dates by flagging rows for review', () => {
    const multiTableText = [
      'Preliminary Schedule:',
      'Period\tBegins\tEnds',
      'Preliminary Screening\t20-01-2027',
      'Shortlisting & Prototype Evaluation\t05/06/2027\t25 January 2027',
      '',
      'Final Phase Schedule:',
      'Stage    Start    End',
      'Custom Mentor Demo   12 February 2027   14 February 2027',
    ].join('\n');

    const rows = extractScheduleTablesFromText(multiTableText);
    expect(rows).toHaveLength(3);

    // Row 1 missing one column -> flagged
    expect(rows[0]!.period).toBe('Preliminary Screening');
    expect(rows[0]!.needsReview).toBe(true);

    // Row 2 has ambiguous 05/06/2027 -> startDate null + flagged
    expect(rows[1]!.period).toBe('Shortlisting & Prototype Evaluation');
    expect(rows[1]!.startDate).toBeNull();
    expect(rows[1]!.endDate).toBe('2027-01-25T00:00:00.000Z');
    expect(rows[1]!.needsReview).toBe(true);

    // Second table picked up cleanly
    expect(rows[2]).toMatchObject({
      period: 'Custom Mentor Demo',
      startDate: '2027-02-12T00:00:00.000Z',
      endDate: '2027-02-14T00:00:00.000Z',
      needsReview: false,
    });
  });
});
