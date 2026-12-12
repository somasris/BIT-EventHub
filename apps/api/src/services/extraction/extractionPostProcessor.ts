import type {
  AiExtractionCandidate,
  ExtractedEventData,
  ExtractedRound,
  ExtractionFieldEvidence,
  UncertainField,
  UnmappedExtractionItem,
} from '@bit-event-hub/shared';

const PROOF_FORM_CONTEXT_PATTERNS = [
  /registration\s*proof/i,
  /submit\s*(?:your\s*)?(?:registration\s*)?(?:proof|details|receipt|screenshot)/i,
  /college\s*(?:google\s*)?(?:form|registration|proof|portal|tracking)/i,
  /proof\s*(?:submission|upload|form)/i,
  /bit\s*(?:google\s*)?(?:form|proof|tracking|students?\s*form)/i,
  /after\s*registering.*(?:fill|submit|upload)/i,
  /upload\s*(?:confirmation|receipt|proof|screenshot)/i,
  /confirm\s*(?:your\s*)?(?:participation|registration)\s*(?:with|at|to)\s*(?:college|department|bit)/i,
];

const OFFICIAL_REG_CONTEXT_PATTERNS = [
  /official\s*(?:event\s*)?(?:registration|register|portal|link|website)/i,
  /register\s*(?:on|at|via|here|now)/i,
  /registration\s*(?:link|url|portal)\b(?!\s*proof)/i,
  /unstop\.com|devfolio\.co|devpost\.com|lu\.ma|eventbrite|hackerearth|kaggle|mlh\.io/i,
  /organis(?:er|ed)\s*(?:portal|form|link|registration)/i,
];

const WEBSITE_ONLY_CONTEXT_PATTERNS = [
  /official\s*website/i,
  /event\s*website/i,
  /more\s*details?\s*(?:at|on)/i,
  /brochure|handbook/i,
];

const MONTH_INDEX: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

export interface FlexibleParsedDate {
  iso: string | null;
  originalText: string;
  ambiguous: boolean;
  reason?: string;
}

/**
 * Parses written dates (e.g. "15 January 2027"), ISO dates, and DD/MM/YYYY or DD-MM-YYYY
 * without blindly flipping ambiguous day/month pairs (when both values <= 12).
 */
export function parseFlexibleDate(raw: string | null | undefined): FlexibleParsedDate | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // 1. Strict ISO-8601 date / datetime (YYYY-MM-DD...)
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return { iso: parsed.toISOString(), originalText: trimmed, ambiguous: false };
    }
  }

  // 2. Slash or dash numeric date: D/M/YYYY or D-M-YYYY
  const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/);
  if (dmyMatch) {
    const first = Number(dmyMatch[1]);
    const second = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    const hour = dmyMatch[4] ? Number(dmyMatch[4]) : 0;
    const min = dmyMatch[5] ? Number(dmyMatch[5]) : 0;

    if (first > 12 && second <= 12) {
      // Unambiguous DD/MM/YYYY
      const d = new Date(Date.UTC(year, second - 1, first, hour, min));
      if (!Number.isNaN(d.getTime())) {
        return { iso: d.toISOString(), originalText: trimmed, ambiguous: false };
      }
    } else if (second > 12 && first <= 12) {
      // Unambiguous MM/DD/YYYY
      const d = new Date(Date.UTC(year, first - 1, second, hour, min));
      if (!Number.isNaN(d.getTime())) {
        return { iso: d.toISOString(), originalText: trimmed, ambiguous: false };
      }
    } else if (first <= 12 && second <= 12 && first !== second) {
      // Ambiguous DD/MM vs MM/DD — flag for admin review
      return {
        iso: null,
        originalText: trimmed,
        ambiguous: true,
        reason: `Ambiguous numeric date "${trimmed}" (could be DD/MM or MM/DD).`,
      };
    } else if (first <= 12 && first === second) {
      const d = new Date(Date.UTC(year, second - 1, first, hour, min));
      if (!Number.isNaN(d.getTime())) {
        return { iso: d.toISOString(), originalText: trimmed, ambiguous: false };
      }
    }
  }

  // 3. Written dates: "15 January 2027", "15th Jan 2027", "January 15, 2027"
  const dayFirst = trimmed.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+),?\s+(\d{4})$/);
  if (dayFirst) {
    const day = Number(dayFirst[1]);
    const monthIdx = MONTH_INDEX[dayFirst[2]!.toLowerCase()];
    const year = Number(dayFirst[3]);
    if (monthIdx !== undefined && day >= 1 && day <= 31) {
      const d = new Date(Date.UTC(year, monthIdx, day, 0, 0));
      return { iso: d.toISOString(), originalText: trimmed, ambiguous: false };
    }
  }

  const monthFirst = trimmed.match(/^([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/);
  if (monthFirst) {
    const monthIdx = MONTH_INDEX[monthFirst[1]!.toLowerCase()];
    const day = Number(monthFirst[2]);
    const year = Number(monthFirst[3]);
    if (monthIdx !== undefined && day >= 1 && day <= 31) {
      const d = new Date(Date.UTC(year, monthIdx, day, 0, 0));
      return { iso: d.toISOString(), originalText: trimmed, ambiguous: false };
    }
  }

  return {
    iso: null,
    originalText: trimmed,
    ambiguous: true,
    reason: `Unrecognized date format "${trimmed}".`,
  };
}

function normalizeUrl(raw: string): string {
  return raw.replace(/[),.;!?]+$/, '').trim();
}

function extractContextSnippet(rawText: string, index: number, span = 140): string {
  const start = Math.max(0, index - span);
  const end = Math.min(rawText.length, index + span);
  return rawText.slice(start, end).replace(/\s+/g, ' ').trim();
}

function extractLineScopedUrlContext(rawText: string, index: number, urlLength: number): string {
  const lineStart = rawText.lastIndexOf('\n', index - 1) + 1;
  const rawLineEnd = rawText.indexOf('\n', index + urlLength);
  const lineEnd = rawLineEnd === -1 ? rawText.length : rawLineEnd;
  const currentLine = rawText.slice(lineStart, lineEnd).trim();
  const prefixOnLine = rawText.slice(lineStart, index).trim();

  if (prefixOnLine.length === 0 && lineStart > 0) {
    const beforePrev = rawText.slice(0, lineStart - 1).trimEnd();
    const prevStart = beforePrev.lastIndexOf('\n') + 1;
    const prevLine = beforePrev.slice(prevStart).trim();
    if (prevLine && !/https?:\/\//i.test(prevLine)) {
      return `${prevLine} ${currentLine}`.replace(/\s+/g, ' ').trim();
    }
  }

  return currentLine.replace(/\s+/g, ' ');
}

function classifyUrlContext(
  url: string,
  context: string,
): 'OFFICIAL_REGISTRATION' | 'COLLEGE_PROOF' | 'WEBSITE' | 'UNCLEAR' {
  const isProof = PROOF_FORM_CONTEXT_PATTERNS.some((p) => p.test(context));
  if (isProof) return 'COLLEGE_PROOF';

  const isOfficialReg = OFFICIAL_REG_CONTEXT_PATTERNS.some((p) => p.test(context));
  if (isOfficialReg) return 'OFFICIAL_REGISTRATION';

  const isWebsite = WEBSITE_ONLY_CONTEXT_PATTERNS.some((p) => p.test(context));
  if (isWebsite) return 'WEBSITE';

  if (/unstop\.com|devfolio\.co|devpost\.com|lu\.ma|eventbrite|hackerearth/i.test(url)) {
    return 'OFFICIAL_REGISTRATION';
  }

  return 'UNCLEAR';
}

function findUrlContext(rawText: string, targetUrl: string): string | null {
  const idx = rawText.indexOf(targetUrl);
  if (idx === -1) return null;
  return extractLineScopedUrlContext(rawText, idx, targetUrl.length);
}

function sameCalendarDay(
  aIso: string | null | undefined,
  bIso: string | null | undefined,
): boolean {
  if (!aIso || !bIso) return false;
  return aIso.slice(0, 10) === bIso.slice(0, 10);
}

function extractRawDatesForUnmappedCheck(rawText: string): Array<{ raw: string; excerpt: string }> {
  const found: Array<{ raw: string; excerpt: string }> = [];
  const regex =
    /\b(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan|January|Feb|February|Mar|March|Apr|April|May|Jun|June|Jul|July|Aug|August|Sep|Sept|September|Oct|October|Nov|November|Dec|December)\s+\d{4}|(?:Jan|January|Feb|February|Mar|March|Apr|April|May|Jun|June|Jul|July|Aug|August|Sep|Sept|September|Oct|October|Nov|November|Dec|December)\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4})\b/gi;

  let m: RegExpExecArray | null;
  while ((m = regex.exec(rawText)) !== null) {
    found.push({
      raw: m[0],
      excerpt: extractContextSnippet(rawText, m.index, 90),
    });
  }
  return found;
}

function deduplicateEvidence(items: ExtractionFieldEvidence[]): ExtractionFieldEvidence[] {
  const map = new Map<string, ExtractionFieldEvidence>();
  for (const item of items) {
    const existing = map.get(item.field);
    if (!existing || existing.status === 'CONFIRMED') {
      map.set(item.field, item);
    }
  }
  return Array.from(map.values());
}

function deduplicateUncertain(items: UncertainField[]): UncertainField[] {
  const seen = new Set<string>();
  const out: UncertainField[] = [];
  for (const item of items) {
    const key = `${item.field}::${item.reason}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}

/**
 * Post-processes AI-extracted candidates against raw source text:
 * - Separates official registration URLs from college Google proof forms.
 * - Flags ambiguous slash/dash dates and suspicious date overlaps instead of silently guessing.
 * - Retains unmapped dates & URLs cleanly for admin review.
 * - Normalizes round ordering and preserves supporting evidence without fabricating confidence %.
 */
export function postProcessExtractionCandidate(
  candidate: AiExtractionCandidate,
  rawText: string,
): {
  data: ExtractedEventData;
  uncertainFields: UncertainField[];
  evidence: ExtractionFieldEvidence[];
} {
  const uncertainFields: UncertainField[] = [...(candidate.uncertainFields ?? [])];
  const evidence: ExtractionFieldEvidence[] = [
    ...(candidate.evidence ?? []),
    ...(candidate.data.evidence ?? []),
  ];
  const unmappedItems: UnmappedExtractionItem[] = [...(candidate.data.unmappedItems ?? [])];

  let officialRegistrationUrl =
    candidate.data.officialRegistrationUrl ?? candidate.data.registrationUrl ?? null;
  let collegeProofSubmissionUrl = candidate.data.collegeProofSubmissionUrl ?? null;

  // Extract all HTTP(S) URLs from raw source text and analyze surrounding context
  const urlMatches: Array<{ url: string; excerpt: string }> = [];
  const urlRegex = /https?:\/\/[^\s<>")]+/gi;
  let uMatch: RegExpExecArray | null;
  while ((uMatch = urlRegex.exec(rawText)) !== null) {
    const cleanUrl = normalizeUrl(uMatch[0]);
    if (!urlMatches.some((x) => x.url === cleanUrl)) {
      urlMatches.push({
        url: cleanUrl,
        excerpt: extractLineScopedUrlContext(rawText, uMatch.index, cleanUrl.length),
      });
    }
  }

  for (const { url, excerpt } of urlMatches) {
    const role = classifyUrlContext(url, excerpt);

    // Prevent college proof submission Google Form from masquerading as official registration URL
    if (role === 'COLLEGE_PROOF') {
      if (officialRegistrationUrl === url) {
        officialRegistrationUrl = null;
        uncertainFields.push({
          field: 'officialRegistrationUrl',
          reason:
            'Reclassified college registration proof form away from official registration link.',
        });
      }
      if (!collegeProofSubmissionUrl) {
        collegeProofSubmissionUrl = url;
      }
      evidence.push({
        field: 'collegeProofSubmissionUrl',
        extractedValue: url,
        originalText: url,
        sourceExcerpt: excerpt,
        status: 'CONFIRMED',
        reason: 'Matched college registration proof submission context.',
      });
    } else if (role === 'OFFICIAL_REGISTRATION') {
      if (!officialRegistrationUrl && url !== collegeProofSubmissionUrl) {
        officialRegistrationUrl = url;
      }
      if (officialRegistrationUrl === url) {
        evidence.push({
          field: 'officialRegistrationUrl',
          extractedValue: url,
          originalText: url,
          sourceExcerpt: excerpt,
          status: 'CONFIRMED',
          reason: 'Matched official event registration link context.',
        });
      }
    } else if (role === 'UNCLEAR') {
      const alreadyAssigned =
        url === officialRegistrationUrl ||
        url === collegeProofSubmissionUrl ||
        url === candidate.data.officialWebsite;

      if (!alreadyAssigned) {
        unmappedItems.push({
          kind: 'URL',
          rawValue: url,
          sourceExcerpt: excerpt,
          reason: 'Link purpose is unclear from surrounding context — review required.',
        });
      } else if (url === officialRegistrationUrl) {
        uncertainFields.push({
          field: 'officialRegistrationUrl',
          reason: 'Link purpose was unclear from source wording — verify official vs proof link.',
        });
        evidence.push({
          field: 'officialRegistrationUrl',
          extractedValue: url,
          originalText: url,
          sourceExcerpt: excerpt,
          status: 'NEEDS_REVIEW',
          reason: 'Surrounding text did not explicitly distinguish official vs proof link.',
        });
      }
    }
  }

  // Flag if officialRegistrationUrl equals collegeProofSubmissionUrl
  if (
    officialRegistrationUrl &&
    collegeProofSubmissionUrl &&
    officialRegistrationUrl === collegeProofSubmissionUrl
  ) {
    uncertainFields.push({
      field: 'collegeProofSubmissionUrl',
      reason: 'Same URL appeared for both official registration and college proof — verify links.',
    });
  }

  // Ensure sourceExcerpt is attached to official/proof links if assigned
  if (officialRegistrationUrl && !evidence.some((e) => e.field === 'officialRegistrationUrl')) {
    const excerpt = findUrlContext(rawText, officialRegistrationUrl);
    evidence.push({
      field: 'officialRegistrationUrl',
      extractedValue: officialRegistrationUrl,
      originalText: officialRegistrationUrl,
      sourceExcerpt: excerpt,
      status: uncertainFields.some((u) => u.field === 'officialRegistrationUrl')
        ? 'NEEDS_REVIEW'
        : 'CONFIRMED',
      reason: null,
    });
  }
  if (collegeProofSubmissionUrl && !evidence.some((e) => e.field === 'collegeProofSubmissionUrl')) {
    const excerpt = findUrlContext(rawText, collegeProofSubmissionUrl);
    evidence.push({
      field: 'collegeProofSubmissionUrl',
      extractedValue: collegeProofSubmissionUrl,
      originalText: collegeProofSubmissionUrl,
      sourceExcerpt: excerpt,
      status: uncertainFields.some((u) => u.field === 'collegeProofSubmissionUrl')
        ? 'NEEDS_REVIEW'
        : 'CONFIRMED',
      reason: null,
    });
  }

  // Normalize & order rounds
  const rounds: ExtractedRound[] = (candidate.data.rounds ?? [])
    .map((round, index) => ({
      ...round,
      roundOrder: round.roundOrder || index + 1,
    }))
    .sort((a, b) => a.roundOrder - b.roundOrder)
    .map((round, idx) => ({
      ...round,
      roundOrder: idx + 1,
    }));

  // Safeguard: flag if registrationDeadline shares same day as a Finale / Round 2+ date without explicit wording
  if (candidate.data.registrationDeadline && rounds.length > 0) {
    const conflictingRound = rounds.find(
      (r) =>
        (r.isFinale || r.roundOrder >= 2) &&
        sameCalendarDay(r.roundDate, candidate.data.registrationDeadline),
    );
    if (conflictingRound) {
      uncertainFields.push({
        field: 'registrationDeadline',
        reason: `Registration deadline falls on the same day as "${conflictingRound.name}" — please verify.`,
      });
    }
  }

  // Scan raw dates in text to retain unmapped dates or flag ambiguous slash/dash dates
  const rawDates = extractRawDatesForUnmappedCheck(rawText);
  const knownDateDays = new Set<string>();
  for (const iso of [
    candidate.data.registrationStartDate,
    candidate.data.registrationDeadline,
    candidate.data.eventStartDate,
    candidate.data.eventEndDate,
    candidate.data.submissionDeadline,
    candidate.data.resultAnnouncementDate,
    ...rounds.flatMap((r) => [r.roundDate, r.roundEndDate, r.submissionDeadline]),
  ]) {
    if (iso) knownDateDays.add(iso.slice(0, 10));
  }

  for (const item of rawDates) {
    const parsed = parseFlexibleDate(item.raw);
    if (parsed?.ambiguous) {
      if (!unmappedItems.some((u) => u.rawValue === item.raw)) {
        unmappedItems.push({
          kind: 'DATE',
          rawValue: item.raw,
          sourceExcerpt: item.excerpt,
          reason: parsed.reason ?? 'Ambiguous date format — verify DD/MM vs MM/DD.',
        });
      }
      uncertainFields.push({
        field: 'eventStartDate',
        reason: parsed.reason ?? `Ambiguous date "${item.raw}" detected in source.`,
      });
    } else if (parsed?.iso && !knownDateDays.has(parsed.iso.slice(0, 10))) {
      if (!unmappedItems.some((u) => u.rawValue === item.raw)) {
        unmappedItems.push({
          kind: 'DATE',
          rawValue: item.raw,
          sourceExcerpt: item.excerpt,
          reason:
            'Date detected in announcement was not mapped to a primary schedule field or round.',
        });
      }
    }
  }

  // Ensure evidence entries mark UNCERTAIN when uncertainFields flags them
  for (const uf of uncertainFields) {
    const ev = evidence.find((e) => e.field === uf.field);
    if (ev) {
      ev.status = 'NEEDS_REVIEW';
      ev.reason = ev.reason ?? uf.reason;
    }
  }

  const finalEvidence = deduplicateEvidence(evidence);
  const finalUncertain = deduplicateUncertain(uncertainFields);

  const normalizedData: ExtractedEventData = {
    ...candidate.data,
    registrationUrl: officialRegistrationUrl,
    officialRegistrationUrl,
    collegeProofSubmissionUrl,
    resultAnnouncementDate: candidate.data.resultAnnouncementDate ?? null,
    rounds,
    evidence: finalEvidence,
    unmappedItems,
  };

  return {
    data: normalizedData,
    uncertainFields: finalUncertain,
    evidence: finalEvidence,
  };
}
