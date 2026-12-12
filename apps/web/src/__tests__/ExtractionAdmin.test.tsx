import { QueryClient } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const SAMPLE_MEMBER = {
  id: 'member-1',
  name: 'Campus Member',
  email: 'member@bit.edu',
  role: 'MEMBER',
  status: 'ACTIVE',
  mustChangePassword: false,
  createdVia: 'SELF_REGISTERED',
  lastLoginAt: new Date().toISOString(),
  createdAt: new Date().toISOString(),
  profile: {
    department: 'CSE',
    yearOfStudy: 3,
    bio: null,
    skills: [],
    interests: [],
  },
};

const SAMPLE_ADMIN = {
  ...SAMPLE_MEMBER,
  id: 'admin-1',
  name: 'BIT Group Lead',
  email: 'admin@example.edu',
  role: 'ADMIN',
  createdVia: 'ADMIN_CREATED',
};

const SAMPLE_EXTRACTION = {
  id: 'ext-1',
  sourceId: 'src-1',
  candidateIndex: 0,
  status: 'NEEDS_REVIEW',
  providerName: 'gemini',
  extractedData: {
    title: 'BIT National AI Hackathon 2026',
    shortDescription: '36-hour applied AI hackathon for BIT students.',
    description: 'Teams build ML tools for campus productivity.',
    organiser: 'BIT ACM Chapter',
    suggestedCategory: 'Hackathons',
    categoryId: 'cat-1',
    eligibleYears: [2, 3, 4],
    eligibleDepartments: ['CSE', 'IT'],
    eligibilityDescription: 'Engineering students only',
    difficultyLevel: 'INTERMEDIATE',
    participationType: 'TEAM',
    minimumTeamSize: 2,
    maximumTeamSize: 4,
    registrationStartDate: null,
    registrationDeadline: '2026-09-25T18:29:00.000Z',
    eventStartDate: '2026-10-05T03:30:00.000Z',
    eventEndDate: null,
    submissionDeadline: null,
    registrationUrl: 'https://bit.edu/ai-hack',
    registrationFee: 'Free',
    registrationInstructions: 'Apply with institutional email.',
    mode: 'OFFLINE',
    venue: 'Main Auditorium',
    prizeInformation: 'INR 50,000',
    certificateAvailable: true,
    officialWebsite: 'https://bit.edu/ai-hack',
    contactInformation: 'acm@bit.edu',
  },
  identifiedFields: ['title', 'shortDescription', 'description', 'organiser', 'venue'],
  missingFields: ['registrationStartDate', 'eventEndDate', 'submissionDeadline'],
  uncertainFields: [
    { field: 'submissionDeadline', reason: 'Only registration closing date was stated.' },
  ],
  confidence: { title: 0.96, organiser: 0.91 },
  notes: 'Extracted from forwarded email.',
  errorMessage: null,
  draftEventId: null,
  draftEvent: null,
  reviewedById: null,
  reviewedAt: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  source: {
    id: 'src-1',
    sourceType: 'EMAIL_TEXT',
    sourceLabel: 'AI Hack Circular',
    originalFilename: null,
    submittedUrl: null,
    mimeType: null,
    fileSizeBytes: null,
    rawTextPreview: 'BIT National AI Hackathon 2026 hosted by BIT ACM Chapter.',
    rowErrors: null,
    submittedById: 'admin-1',
    createdAt: new Date().toISOString(),
  },
};

const FAILED_EXTRACTION = {
  ...SAMPLE_EXTRACTION,
  id: 'ext-failed',
  sourceId: 'src-2',
  status: 'FAILED',
  extractedData: null,
  identifiedFields: [],
  missingFields: [],
  uncertainFields: [],
  confidence: null,
  errorMessage: 'AI_TIMEOUT',
  source: {
    ...SAMPLE_EXTRACTION.source,
    id: 'src-2',
    sourceType: 'PDF_UPLOAD',
    originalFilename: 'circular.pdf',
    sourceLabel: 'circular.pdf',
  },
};

describe('Phase 3 Admin Smart Event Extraction Frontend Tests', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('hides Extraction nav and blocks access to /admin/extractions for MEMBER accounts', async () => {
    window.history.pushState({}, '', '/admin/extractions');

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/me')) {
        return Promise.resolve(jsonResponse({ success: true, data: { user: SAMPLE_MEMBER } }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: {} }));
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<App queryClient={client} />);

    await waitFor(() => {
      expect(screen.getByText(/Administrator Access Required/i)).toBeInTheDocument();
    });

    expect(screen.queryByRole('link', { name: /Extraction/i })).not.toBeInTheDocument();
  });

  it('allows ADMIN to open Smart Extraction, submit text, and inspect review details & history', async () => {
    window.history.pushState({}, '', '/admin/extractions');

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url.endsWith('/auth/me')) {
        return Promise.resolve(jsonResponse({ success: true, data: { user: SAMPLE_ADMIN } }));
      }
      if (url.endsWith('/admin/extractions/status')) {
        return Promise.resolve(
          jsonResponse({ success: true, data: { aiConfigured: true, providerName: 'gemini' } }),
        );
      }
      if (url.endsWith('/admin/extractions/text') && method === 'POST') {
        return Promise.resolve(
          jsonResponse(
            {
              success: true,
              data: { sourceId: 'src-1', extractions: [SAMPLE_EXTRACTION], rowErrors: [] },
            },
            201,
          ),
        );
      }
      if (url.endsWith('/admin/extractions/ext-1')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: { extraction: SAMPLE_EXTRACTION, duplicates: [] },
          }),
        );
      }
      if (url.endsWith('/admin/events/categories')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              items: [{ id: 'cat-1', name: 'Hackathons', slug: 'hackathons', sortOrder: 1 }],
            },
          }),
        );
      }
      if (url.includes('/admin/extractions') && method === 'GET') {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              items: [SAMPLE_EXTRACTION, FAILED_EXTRACTION],
              pagination: { page: 1, pageSize: 15, totalItems: 2, totalPages: 1 },
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ success: true, data: {} }));
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<App queryClient={client} />);

    // Admin sees nav link & all 5 input method tabs
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Smart Event Extraction/i })).toBeInTheDocument();
    });

    expect(screen.getByRole('tab', { name: /Paste Email \/ Text/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Upload PDF/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Upload Poster \/ Image/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Submit Event URL/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Import CSV \/ Excel/i })).toBeInTheDocument();

    // Submit pasted announcement text
    const textarea = screen.getByLabelText(/College Email or Event Announcement Text/i);
    fireEvent.change(textarea, {
      target: {
        value:
          'BIT National AI Hackathon 2026 hosted by BIT ACM Chapter at Main Auditorium on Oct 5 2026.',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /Extract Event Information/i }));

    // Review page renders identified/missing/uncertain fields & source preview
    await waitFor(() => {
      expect(screen.getByDisplayValue('BIT National AI Hackathon 2026')).toBeInTheDocument();
    });
    expect(
      screen.getAllByText(/Only registration closing date was stated\./i).length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: /Save as Draft/i })).toBeInTheDocument();

    // Navigate to Extraction History
    fireEvent.click(screen.getByRole('link', { name: /Back to Extraction History/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Extraction History/i })).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('circular.pdf')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
  });

  it('displays Event Schedule rounds, dual registration links, evidence without %, and allows editing rounds before saving draft', async () => {
    window.history.pushState({}, '', '/admin/extractions/ext-multi-1');

    const enhancedExtraction = {
      ...SAMPLE_EXTRACTION,
      id: 'ext-multi-1',
      extractedData: {
        ...SAMPLE_EXTRACTION.extractedData,
        officialRegistrationUrl: 'https://unstop.com/bit-hack-2027',
        collegeProofSubmissionUrl: 'https://docs.google.com/forms/d/e/bit-proof/viewform',
        resultAnnouncementDate: '2027-02-02T10:00:00.000Z',
        rounds: [
          {
            roundOrder: 1,
            name: 'Round 1 – Online Screening',
            roundType: 'SCREENING',
            roundDate: '2027-01-15T09:00:00.000Z',
            roundEndDate: null,
            submissionDeadline: '2027-01-14T18:00:00.000Z',
            description: 'Quiz + problem selection.',
            sourceExcerpt: 'Round 1 – Online Screening – 15 January 2027',
            originalDateText: '15 January 2027',
            isFinale: false,
            needsReview: false,
          },
          {
            roundOrder: 2,
            name: 'Grand Finale',
            roundType: 'FINALE',
            roundDate: '2027-01-28T09:00:00.000Z',
            roundEndDate: null,
            submissionDeadline: null,
            description: 'Live demo.',
            sourceExcerpt: 'Grand Finale – 28 January 2027',
            originalDateText: '28 January 2027',
            isFinale: true,
            needsReview: true,
          },
        ],
        evidence: [
          {
            field: 'officialRegistrationUrl',
            extractedValue: 'https://unstop.com/bit-hack-2027',
            originalText: 'Register on Unstop',
            sourceExcerpt: 'Official registration: https://unstop.com/bit-hack-2027',
            status: 'CONFIRMED',
            reason: null,
          },
          {
            field: 'collegeProofSubmissionUrl',
            extractedValue: 'https://docs.google.com/forms/d/e/bit-proof/viewform',
            originalText: 'Submit registration proof',
            sourceExcerpt:
              'Submit registration proof: https://docs.google.com/forms/d/e/bit-proof/viewform',
            status: 'CONFIRMED',
            reason: null,
          },
        ],
        unmappedItems: [
          {
            kind: 'DATE',
            rawValue: '05/06/2027',
            sourceExcerpt: 'Tentative demo 05/06/2027',
            reason: 'Ambiguous numeric date (DD/MM vs MM/DD).',
          },
        ],
      },
      evidence: [
        {
          field: 'officialRegistrationUrl',
          extractedValue: 'https://unstop.com/bit-hack-2027',
          originalText: 'Register on Unstop',
          sourceExcerpt: 'Official registration: https://unstop.com/bit-hack-2027',
          status: 'CONFIRMED',
          reason: null,
        },
        {
          field: 'collegeProofSubmissionUrl',
          extractedValue: 'https://docs.google.com/forms/d/e/bit-proof/viewform',
          originalText: 'Submit registration proof',
          sourceExcerpt:
            'Submit registration proof: https://docs.google.com/forms/d/e/bit-proof/viewform',
          status: 'CONFIRMED',
          reason: null,
        },
      ],
    };

    const savedDrafts: Array<Record<string, unknown>> = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';
      if (url.endsWith('/auth/me')) {
        return Promise.resolve(jsonResponse({ success: true, data: { user: SAMPLE_ADMIN } }));
      }
      if (url.endsWith('/auth/csrf')) {
        return Promise.resolve(jsonResponse({ success: true, data: { csrfToken: 'csrf-1' } }));
      }
      if (url.endsWith('/admin/events/categories')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: { items: [{ id: 'cat-1', name: 'Hackathons', slug: 'hackathons' }] },
          }),
        );
      }
      if (url.endsWith('/admin/extractions/ext-multi-1')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: { extraction: enhancedExtraction, duplicates: [] },
          }),
        );
      }
      if (url.endsWith('/admin/extractions/ext-multi-1/save-draft') && method === 'POST') {
        savedDrafts.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              extraction: { ...enhancedExtraction, status: 'SAVED_AS_DRAFT' },
              event: {
                id: 'ev-new-1',
                title: 'BIT National AI Hackathon 2026',
                slug: 'bit-hack',
                status: 'DRAFT',
              },
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ success: true, data: {} }));
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<App queryClient={client} />);

    await waitFor(() => {
      expect(screen.getByText('Event Schedule & Rounds')).toBeInTheDocument();
    });

    // Verifies no fabricated confidence % indicators are shown
    expect(screen.queryByText(/Confidence Indicators/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Verification & Source Evidence/i)).toBeInTheDocument();
    expect(screen.getByText(/Unmapped Dates & Links/i)).toBeInTheDocument();

    // Verifies both registration links & previews exist
    expect(screen.getByLabelText(/Official Event Registration URL/i)).toHaveValue(
      'https://unstop.com/bit-hack-2027',
    );
    expect(screen.getByLabelText(/College Registration Proof Submission URL/i)).toHaveValue(
      'https://docs.google.com/forms/d/e/bit-proof/viewform',
    );
    expect(
      screen.getByRole('link', { name: 'Preview official registration link' }),
    ).toHaveAttribute('href', 'https://unstop.com/bit-hack-2027');
    expect(
      screen.getByRole('link', { name: 'Preview college proof submission link' }),
    ).toHaveAttribute('href', 'https://docs.google.com/forms/d/e/bit-proof/viewform');

    // Admin adds another round dynamically and saves draft
    fireEvent.click(screen.getByRole('button', { name: /Add Round/i }));
    expect(screen.getByDisplayValue('Round 3')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Save as Draft/i }));
    await waitFor(() => {
      expect(savedDrafts).toHaveLength(1);
    });
    const saved = savedDrafts[0]!;
    expect(saved['officialRegistrationUrl']).toBe('https://unstop.com/bit-hack-2027');
    expect(saved['collegeProofSubmissionUrl']).toBe(
      'https://docs.google.com/forms/d/e/bit-proof/viewform',
    );
    expect((saved['rounds'] as unknown[]).length).toBe(3);
  });

  it('renders editable Period | Begins | Ends | Start Date | End Date schedule table and syncs edits/reordering to draft save', async () => {
    window.history.pushState({}, '', '/admin/extractions/ext-table-1');

    const tableExtraction = {
      ...SAMPLE_EXTRACTION,
      id: 'ext-table-1',
      extractedData: {
        ...SAMPLE_EXTRACTION.extractedData,
        registrationStartDate: null,
        registrationDeadline: '2026-12-30T00:00:00.000Z',
        officialRegistrationUrl: 'https://devfolio.co/clone-2026',
        collegeProofSubmissionUrl: 'https://docs.google.com/forms/d/e/clone-proof/viewform',
        scheduleRows: [
          {
            order: 1,
            period: 'Registration',
            beginsText: 'Opens',
            endsText: '30th December 2026',
            startDate: null,
            endDate: '2026-12-30T00:00:00.000Z',
            scheduleType: 'REGISTRATION',
            sourceExcerpt: 'Registration Opens 30th December 2026',
            needsReview: false,
            reviewReason: null,
          },
          {
            order: 2,
            period: 'Round 1 - Idea Submission',
            beginsText: 'Opens',
            endsText: '30th December 2026',
            startDate: null,
            endDate: '2026-12-30T00:00:00.000Z',
            scheduleType: 'SUBMISSION',
            sourceExcerpt: 'Round 1 - Idea Submission Opens 30th December 2026',
            needsReview: false,
            reviewReason: null,
          },
          {
            order: 3,
            period: 'Round 2 - 72-Hour Full Software Clone Finale',
            beginsText: '03rd January 2026',
            endsText: '06th January 2026',
            startDate: '2026-01-03T00:00:00.000Z',
            endDate: '2026-01-06T00:00:00.000Z',
            scheduleType: 'FINALE',
            sourceExcerpt:
              'Round 2 - 72-Hour Full / Software Clone Finale 03rd January 2026 06th January 2026',
            needsReview: true,
            reviewReason: 'Check multi-line period alignment.',
          },
        ],
        rounds: [
          {
            roundOrder: 1,
            name: 'Round 1 - Idea Submission',
            roundType: 'SUBMISSION',
            beginsText: 'Opens',
            endsText: '30th December 2026',
            roundDate: null,
            roundEndDate: null,
            submissionDeadline: '2026-12-30T00:00:00.000Z',
            description: null,
            sourceExcerpt: 'Round 1 - Idea Submission Opens 30th December 2026',
            originalDateText: 'Opens — 30th December 2026',
            isFinale: false,
            needsReview: false,
          },
          {
            roundOrder: 2,
            name: 'Round 2 - 72-Hour Full Software Clone Finale',
            roundType: 'FINALE',
            beginsText: '03rd January 2026',
            endsText: '06th January 2026',
            roundDate: '2026-01-03T00:00:00.000Z',
            roundEndDate: '2026-01-06T00:00:00.000Z',
            submissionDeadline: null,
            description: null,
            sourceExcerpt:
              'Round 2 - 72-Hour Full / Software Clone Finale 03rd January 2026 06th January 2026',
            originalDateText: '03rd January 2026 — 06th January 2026',
            isFinale: true,
            needsReview: true,
          },
        ],
        evidence: [],
        unmappedItems: [],
      },
      evidence: [],
    };

    const savedPayloads: Array<Record<string, unknown>> = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';
      if (url.endsWith('/auth/me')) {
        return Promise.resolve(jsonResponse({ success: true, data: { user: SAMPLE_ADMIN } }));
      }
      if (url.endsWith('/auth/csrf')) {
        return Promise.resolve(jsonResponse({ success: true, data: { csrfToken: 'csrf-1' } }));
      }
      if (url.endsWith('/admin/events/categories')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: { items: [{ id: 'cat-1', name: 'Hackathons', slug: 'hackathons' }] },
          }),
        );
      }
      if (url.endsWith('/admin/extractions/ext-table-1')) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: { extraction: tableExtraction, duplicates: [] },
          }),
        );
      }
      if (url.endsWith('/admin/extractions/ext-table-1/save-draft') && method === 'POST') {
        savedPayloads.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              extraction: { ...tableExtraction, status: 'SAVED_AS_DRAFT' },
              event: {
                id: 'ev-new-table',
                title: 'BIT National AI Hackathon 2026',
                slug: 'bit-hack-table',
                status: 'DRAFT',
              },
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ success: true, data: {} }));
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<App queryClient={client} />);

    await waitFor(() => {
      expect(screen.getByText('Extracted Schedule Table')).toBeInTheDocument();
    });

    // Preserves textual "Opens" in Begins column & "Registration Deadline" / "Round Deadline" badges
    expect(screen.getByLabelText('Begins text row 1')).toHaveValue('Opens');
    expect(screen.getByLabelText('Begins text row 2')).toHaveValue('Opens');
    expect(screen.getByText('Check multi-line period alignment.')).toBeInTheDocument();
    expect(screen.getAllByText('Not specified').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Registration Deadline', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getByText('Round Deadline', { selector: 'span' })).toBeInTheDocument();

    // Admin adds a new schedule row and edits its Period & dates, then saves draft
    fireEvent.click(screen.getByRole('button', { name: /Add Schedule Row/i }));
    const period4 = screen.getByLabelText('Schedule period row 4');
    fireEvent.change(period4, { target: { value: 'Prototype Demo' } });
    fireEvent.change(screen.getByLabelText('Start date row 4'), {
      target: { value: '2026-12-31' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Save as Draft/i }));
    await waitFor(() => {
      expect(savedPayloads).toHaveLength(1);
    });
    const saved = savedPayloads[0]!;
    const savedRounds = saved['rounds'] as Array<{ name: string; beginsText: string | null }>;
    expect(
      savedRounds.some((r) => r.name === 'Round 1 - Idea Submission' && r.beginsText === 'Opens'),
    ).toBe(true);
    expect(savedRounds.some((r) => r.name === 'Prototype Demo')).toBe(true);
  });
});
