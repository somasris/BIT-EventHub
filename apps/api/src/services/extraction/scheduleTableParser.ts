import type { ExtractedScheduleRow } from '@bit-event-hub/shared';
import { parseFlexibleDate } from './extractionPostProcessor.js';

const HEADER_PERIOD_PATTERN = /^(?:period|phase|stage|round|activity|milestone|event|schedule)$/i;
const HEADER_BEGINS_PATTERN = /^(?:begins?|starts?|start\s*date|opening|from)$/i;
const HEADER_ENDS_PATTERN = /^(?:ends?|end\s*date|closes?|closing|deadline|last\s*date|to)$/i;

const TEXTUAL_STATUS_PATTERNS = [
  /^opens?$/i,
  /^open\s*now$/i,
  /^live$/i,
  /^ongoing$/i,
  /^immediate(?:ly)?$/i,
  /^tba$/i,
  /^tbd$/i,
  /^to\s*be\s*(?:announced|decided|notified)$/i,
  /^not\s*specified$/i,
  /^-+$/,
  /^n\/a$/i,
];

const SECTION_BREAK_PATTERNS = [
  /^(?:official\s+)?(?:event\s+)?registration\s*(?:link|url|portal)\s*:/i,
  /^(?:college|bit|submit)\s*(?:registration\s*)?proof\b/i,
  /^https?:\/\//i,
  /^(?:venue|eligibility|prizes?|contact|organis(?:er|ed)|mode|notes?|instructions?)\s*:/i,
];

function splitColumns(line: string): string[] {
  if (line.includes('|')) {
    return line
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((cell) => cell.trim())
      .filter((cell) => cell.length > 0);
  }
  if (line.includes('\t')) {
    return line
      .split(/\t+/)
      .map((cell) => cell.trim())
      .filter((cell) => cell.length > 0);
  }
  return line
    .split(/\s{2,}/)
    .map((cell) => cell.trim())
    .filter((cell) => cell.length > 0);
}

function isHeaderLine(line: string): { isHeader: boolean; hasExplicitEndsColumn: boolean } {
  const cols = splitColumns(line);
  if (cols.length < 2) {
    // Fallback check when columns have only single spaces on compact lines like "Period Begins Ends"
    const normalized = line.trim().toLowerCase().replace(/\s+/g, ' ');
    if (
      normalized === 'period begins ends' ||
      normalized === 'phase begins ends' ||
      normalized === 'stage begins ends' ||
      normalized === 'round begins ends'
    ) {
      return { isHeader: true, hasExplicitEndsColumn: true };
    }
    return { isHeader: false, hasExplicitEndsColumn: false };
  }

  const hasPeriod = cols.some((c) => HEADER_PERIOD_PATTERN.test(c));
  const hasBegins = cols.some((c) => HEADER_BEGINS_PATTERN.test(c));
  const hasEnds = cols.some((c) => HEADER_ENDS_PATTERN.test(c));

  if ((hasPeriod && hasBegins) || (hasBegins && hasEnds)) {
    return { isHeader: true, hasExplicitEndsColumn: hasEnds };
  }
  return { isHeader: false, hasExplicitEndsColumn: false };
}

function isDividerLine(line: string): boolean {
  const trimmed = line.trim();
  return /^[-=|+:\s]+$/.test(trimmed) && trimmed.includes('-');
}

export function classifySchedulePeriodType(
  period: string,
  beginsText: string | null,
  startDate: string | null,
  endDate: string | null,
): string {
  const normalized = period.trim().toLowerCase();
  if (
    (/\bregistration\b|\bregister\b|\benrol/i.test(normalized) &&
      !/\bround\s*\d/i.test(normalized)) ||
    normalized === 'registration'
  ) {
    return 'REGISTRATION';
  }
  if (/\bgrand\s*finale\b|\bfinale\b|\bfinal\s*round\b/i.test(normalized)) {
    return 'FINALE';
  }
  if (/\bresult/i.test(normalized)) {
    return 'RESULT';
  }
  if (
    (/\bsubmission\b|\bidea\b|\babstract\b|\bproposal\b/i.test(normalized) ||
      (beginsText && TEXTUAL_STATUS_PATTERNS.some((p) => p.test(beginsText)))) &&
    !startDate &&
    Boolean(endDate)
  ) {
    return 'SUBMISSION';
  }
  if (
    /\bround\b|\bprelim|\bscreen|\bshortlist|\bprototype|\bevaluat|\bstage\b|\bphase\b|\bdemo\b|\bhack/i.test(
      normalized,
    )
  ) {
    return 'ROUND';
  }
  return 'OTHER';
}

function parseCellValue(raw: string | null | undefined): {
  text: string | null;
  iso: string | null;
  ambiguous: boolean;
  reason: string | null;
} {
  if (!raw) {
    return { text: null, iso: null, ambiguous: false, reason: null };
  }
  const cleaned = raw.trim();
  if (!cleaned) {
    return { text: null, iso: null, ambiguous: false, reason: null };
  }
  if (TEXTUAL_STATUS_PATTERNS.some((p) => p.test(cleaned))) {
    return { text: cleaned, iso: null, ambiguous: false, reason: null };
  }

  const parsed = parseFlexibleDate(cleaned);
  if (!parsed) {
    return { text: cleaned, iso: null, ambiguous: false, reason: null };
  }
  if (parsed.iso) {
    return { text: cleaned, iso: parsed.iso, ambiguous: false, reason: null };
  }
  return {
    text: cleaned,
    iso: null,
    ambiguous: true,
    reason: parsed.reason ?? `Could not normalize "${cleaned}" cleanly — verify date.`,
  };
}

function extractInlineTrailingDatesOrStatus(line: string): string[] | null {
  // Handle single-space-separated rows when a date or "Opens" appears near the end
  const pattern =
    /\b(Opens?|Open now|Live|Ongoing|TBA|TBD|\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]+\s+\d{4}|\d{1,2}[/-]\d{1,2}[/-]\d{4})\b/gi;
  const matches = Array.from(line.matchAll(pattern));
  if (matches.length >= 2) {
    const firstIdx = matches[matches.length - 2]!.index ?? 0;
    const secondMatch = matches[matches.length - 1]!;
    const periodPart = line.slice(0, firstIdx).trim();
    const beginsPart = matches[matches.length - 2]![0].trim();
    const endsPart = secondMatch[0].trim();
    if (periodPart.length > 0) {
      return [periodPart, beginsPart, endsPart];
    }
  }
  return null;
}

function buildScheduleRow(
  order: number,
  period: string,
  beginsRaw: string | null,
  endsRaw: string | null,
  sourceExcerpt: string,
  extraReviewReason?: string,
): ExtractedScheduleRow {
  const begins = parseCellValue(beginsRaw);
  const ends = parseCellValue(endsRaw);

  const reasons: string[] = [];
  if (extraReviewReason) reasons.push(extraReviewReason);
  if (begins.ambiguous && begins.reason) reasons.push(begins.reason);
  if (ends.ambiguous && ends.reason) reasons.push(ends.reason);
  if (!begins.text && !ends.text) {
    reasons.push('Schedule row has no Begins or Ends date/status — please verify.');
  } else if (begins.text && !ends.text) {
    reasons.push('Missing Ends value in schedule table — confirm if single-day or ongoing.');
  }

  return {
    order,
    period: period.replace(/\s+/g, ' ').trim(),
    beginsText: begins.text,
    endsText: ends.text,
    startDate: begins.iso,
    endDate: ends.iso,
    scheduleType: classifySchedulePeriodType(period, begins.text, begins.iso, ends.iso),
    sourceExcerpt: sourceExcerpt.replace(/\s+/g, ' ').trim(),
    needsReview: reasons.length > 0,
    reviewReason: reasons.length > 0 ? reasons.join(' ') : null,
  };
}

/**
 * Extracts Period | Begins | Ends schedule rows from plain-text announcements
 * copied from Gmail, Outlook, PDFs, or Markdown tables — including multi-line
 * period names, irregular spaces, tabs, and multiple schedule tables.
 */
export function extractScheduleTablesFromText(rawText: string): ExtractedScheduleRow[] {
  const lines = rawText.split(/\r?\n/);
  const rows: ExtractedScheduleRow[] = [];

  let i = 0;
  while (i < lines.length) {
    const headerCheck = isHeaderLine(lines[i] ?? '');
    if (!headerCheck.isHeader) {
      i += 1;
      continue;
    }

    const headerRawLine = lines[i] ?? '';
    const endsHeaderCol = headerRawLine.toLowerCase().search(/\b(?:ends?|closing|deadline)\b/);

    i += 1;
    let pendingFragments: string[] = [];
    let consecutiveBlanks = 0;

    while (i < lines.length) {
      const rawLine = lines[i] ?? '';
      const trimmed = rawLine.trim();

      if (!trimmed) {
        consecutiveBlanks += 1;
        // Multiple consecutive blank lines without pending fragments suggest end of table block
        if (consecutiveBlanks >= 2 && pendingFragments.length === 0) {
          i += 1;
          break;
        }
        i += 1;
        continue;
      }

      consecutiveBlanks = 0;

      // Another header starts a subsequent schedule table
      if (isHeaderLine(rawLine).isHeader) {
        break;
      }

      if (isDividerLine(rawLine)) {
        i += 1;
        continue;
      }

      if (SECTION_BREAK_PATTERNS.some((p) => p.test(trimmed))) {
        if (pendingFragments.length > 0) {
          const orphanText = pendingFragments.join(' ');
          rows.push(
            buildScheduleRow(
              rows.length + 1,
              orphanText,
              null,
              null,
              orphanText,
              'Row could not be reliably matched to Begins/Ends columns — manual review needed.',
            ),
          );
          pendingFragments = [];
        }
        break;
      }

      let cols = splitColumns(rawLine);
      if (cols.length < 2) {
        const inlineFallback = extractInlineTrailingDatesOrStatus(trimmed);
        if (inlineFallback) {
          cols = inlineFallback;
        }
      }

      if (cols.length >= 3) {
        const periodPart = [...pendingFragments, cols[0]!].join(' ');
        const beginsPart = cols[1]!;
        const endsPart = cols.slice(2).join(' ');
        const sourceExcerpt = [...pendingFragments, trimmed].join(' / ');
        rows.push(
          buildScheduleRow(rows.length + 1, periodPart, beginsPart, endsPart, sourceExcerpt),
        );
        pendingFragments = [];
      } else if (cols.length === 2) {
        const periodPart = [...pendingFragments, cols[0]!].join(' ');
        const secondCol = cols[1]!;
        const secondStartPos = rawLine.indexOf(secondCol);
        const sourceExcerpt = [...pendingFragments, trimmed].join(' / ');

        // Distinguish single-value column using column offset vs header or closing keyword
        const likelyEnds =
          (endsHeaderCol > 0 && secondStartPos >= endsHeaderCol - 6) ||
          /^(?:closes?|ends?|deadline)\b/i.test(secondCol);

        rows.push(
          buildScheduleRow(
            rows.length + 1,
            periodPart,
            likelyEnds ? null : secondCol,
            likelyEnds ? secondCol : null,
            sourceExcerpt,
            'Only one date/status column detected — verify Begins vs Ends placement.',
          ),
        );
        pendingFragments = [];
      } else if (/:\s*$/.test(trimmed) && !/\bround\s*\d+\s*-/i.test(trimmed)) {
        // Standalone section/table heading ending with ":" (e.g. "Final Phase Schedule:") ends the current table
        if (pendingFragments.length > 0) {
          const orphanText = pendingFragments.join(' ');
          rows.push(
            buildScheduleRow(
              rows.length + 1,
              orphanText,
              null,
              null,
              orphanText,
              'Incomplete table row missing Begins/Ends values — manual review required.',
            ),
          );
          pendingFragments = [];
        }
        i += 1;
        break;
      } else {
        // Single-column text: either a wrapped Period prefix ("Round 2 - 72-Hour Full")
        // OR an unaligned fragment needing review
        pendingFragments.push(trimmed);
      }

      i += 1;
    }

    if (pendingFragments.length > 0) {
      const trailing = pendingFragments.join(' ');
      rows.push(
        buildScheduleRow(
          rows.length + 1,
          trailing,
          null,
          null,
          trailing,
          'Incomplete table row missing Begins/Ends values — manual review required.',
        ),
      );
    }
  }

  return rows;
}
