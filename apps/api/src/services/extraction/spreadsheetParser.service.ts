import type {
  DifficultyLevel,
  EventMode,
  ExtractedEventData,
  ParticipationType,
  RowValidationError,
} from '@bit-event-hub/shared';
import { parse as parseCsvSync } from 'csv-parse/sync';
import ExcelJS from 'exceljs';
import { HttpError } from '../../middleware/errorHandler.js';
import { parseFlexibleDate } from './extractionPostProcessor.js';

export interface SpreadsheetParseResult {
  validRows: Array<{
    rowNumber: number;
    data: ExtractedEventData;
    notes: string | null;
  }>;
  rowErrors: RowValidationError[];
  totalRows: number;
}

function normalizeHeader(raw: string): string {
  return raw
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_');
}

function cellToString(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'object' && 'text' in val) {
    return String((val as { text?: unknown }).text ?? '').trim();
  }
  if (typeof val === 'object' && 'hyperlink' in val) {
    return String((val as { hyperlink?: unknown }).hyperlink ?? '').trim();
  }
  return String(val).trim();
}

function pickField(row: Record<string, string>, aliases: string[]): string | null {
  for (const key of aliases) {
    const val = row[key];
    if (val !== undefined && val.trim().length > 0) {
      return val.trim();
    }
  }
  return null;
}

function parseIsoOrNull(raw: string | null): string | null {
  if (!raw) return null;
  const flexible = parseFlexibleDate(raw);
  if (flexible?.iso) return flexible.iso;
  if (flexible?.ambiguous) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function parseIntOrNull(raw: string | null): number | null {
  if (!raw) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= 50 ? n : null;
}

function parseMode(raw: string | null): EventMode | null {
  if (!raw) return null;
  const up = raw.toUpperCase();
  if (up === 'ONLINE' || up === 'OFFLINE' || up === 'HYBRID') return up;
  return null;
}

function parseParticipation(raw: string | null): ParticipationType | null {
  if (!raw) return null;
  const up = raw.toUpperCase();
  if (up === 'INDIVIDUAL' || up === 'TEAM' || up === 'BOTH') return up;
  return null;
}

function parseDifficulty(raw: string | null): DifficultyLevel | null {
  if (!raw) return null;
  const up = raw.toUpperCase();
  if (up === 'BEGINNER' || up === 'INTERMEDIATE' || up === 'ADVANCED' || up === 'OPEN') {
    return up;
  }
  return null;
}

function parseBoolOrNull(raw: string | null): boolean | null {
  if (!raw) return null;
  const low = raw.toLowerCase();
  if (['true', 'yes', '1', 'y'].includes(low)) return true;
  if (['false', 'no', '0', 'n'].includes(low)) return false;
  return null;
}

function parseYears(raw: string | null): number[] {
  if (!raw) return [];
  const nums = raw
    .split(/[,;/\s]+/)
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 5);
  return Array.from(new Set(nums)).sort((a, b) => a - b);
}

function parseStringList(raw: string | null): string[] {
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split(/[,;/]+/)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  );
}

function validateSafeUrl(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol === 'http:' || u.protocol === 'https:') {
      return u.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function mapSpreadsheetRow(
  rawRow: Record<string, string>,
  rowNumber: number,
  categories: Array<{ id: string; name: string; slug: string }>,
):
  | { ok: true; data: ExtractedEventData; notes: string | null }
  | { ok: false; error: RowValidationError } {
  const normalized: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawRow)) {
    normalized[normalizeHeader(k)] = v;
  }

  const title = pickField(normalized, ['title', 'event_title', 'event_name', 'name']);
  const organiser = pickField(normalized, ['organiser', 'organizer', 'host', 'club']);
  const shortDescription = pickField(normalized, ['short_description', 'summary', 'tagline']);
  const description = pickField(normalized, ['description', 'details', 'about']);

  if (!title || title.length < 3) {
    return {
      ok: false,
      error: { rowNumber, message: 'Missing or invalid event title (minimum 3 characters).' },
    };
  }

  if (!organiser || organiser.length < 2) {
    return {
      ok: false,
      error: { rowNumber, message: `Row "${title}": missing organiser.` },
    };
  }

  const resolvedDescription = description || shortDescription;
  if (!resolvedDescription || resolvedDescription.length < 10) {
    return {
      ok: false,
      error: {
        rowNumber,
        message: `Row "${title}": description or short_description is missing or too short.`,
      },
    };
  }

  const categoryText = pickField(normalized, ['category', 'event_category', 'type']);
  const matchedCat = categoryText
    ? categories.find(
        (c) =>
          c.name.toLowerCase() === categoryText.toLowerCase() ||
          c.slug.toLowerCase() === categoryText.toLowerCase(),
      )
    : undefined;

  const officialRegUrlRaw = pickField(normalized, [
    'official_registration_url',
    'registration_url',
    'register_url',
    'reg_url',
    'link',
  ]);
  const regUrl = validateSafeUrl(officialRegUrlRaw);
  const collegeProofRaw = pickField(normalized, [
    'college_proof_submission_url',
    'college_proof_url',
    'proof_submission_url',
    'proof_form_url',
  ]);
  const collegeProofUrl = validateSafeUrl(collegeProofRaw);
  const websiteRaw = pickField(normalized, ['official_website', 'website', 'url']);
  const officialWebsite = validateSafeUrl(websiteRaw);

  if (officialRegUrlRaw && !regUrl) {
    return {
      ok: false,
      error: {
        rowNumber,
        message: `Row "${title}": invalid registration_url "${officialRegUrlRaw}".`,
      },
    };
  }
  if (collegeProofRaw && !collegeProofUrl) {
    return {
      ok: false,
      error: {
        rowNumber,
        message: `Row "${title}": invalid college_proof_submission_url "${collegeProofRaw}".`,
      },
    };
  }

  const regDeadlineRaw = pickField(normalized, [
    'registration_deadline',
    'reg_deadline',
    'deadline',
  ]);
  const regDeadline = parseIsoOrNull(regDeadlineRaw);
  if (regDeadlineRaw && !regDeadline) {
    return {
      ok: false,
      error: {
        rowNumber,
        message: `Row "${title}": invalid registration_deadline date "${regDeadlineRaw}".`,
      },
    };
  }

  const startRaw = pickField(normalized, ['event_start_date', 'start_date', 'starts_at']);
  const startDate = parseIsoOrNull(startRaw);
  if (startRaw && !startDate) {
    return {
      ok: false,
      error: { rowNumber, message: `Row "${title}": invalid event_start_date "${startRaw}".` },
    };
  }

  const endRaw = pickField(normalized, ['event_end_date', 'end_date', 'ends_at']);
  const endDate = parseIsoOrNull(endRaw);
  if (endRaw && !endDate) {
    return {
      ok: false,
      error: { rowNumber, message: `Row "${title}": invalid event_end_date "${endRaw}".` },
    };
  }

  const minTeam = parseIntOrNull(pickField(normalized, ['minimum_team_size', 'min_team_size']));
  const maxTeam = parseIntOrNull(pickField(normalized, ['maximum_team_size', 'max_team_size']));
  if (minTeam !== null && maxTeam !== null && minTeam > maxTeam) {
    return {
      ok: false,
      error: {
        rowNumber,
        message: `Row "${title}": minimum_team_size (${minTeam}) exceeds maximum_team_size (${maxTeam}).`,
      },
    };
  }

  const data: ExtractedEventData = {
    title,
    shortDescription: shortDescription || resolvedDescription.slice(0, 350),
    description: description || shortDescription || resolvedDescription,
    organiser,
    suggestedCategory: categoryText,
    categoryId: matchedCat?.id ?? null,
    eligibleYears: parseYears(pickField(normalized, ['eligible_years', 'years'])),
    eligibleDepartments: parseStringList(
      pickField(normalized, ['eligible_departments', 'departments']),
    ),
    eligibilityDescription: pickField(normalized, ['eligibility_description', 'eligibility']),
    difficultyLevel: parseDifficulty(pickField(normalized, ['difficulty_level', 'difficulty'])),
    participationType: parseParticipation(
      pickField(normalized, ['participation_type', 'participation']),
    ),
    minimumTeamSize: minTeam,
    maximumTeamSize: maxTeam,
    registrationStartDate: parseIsoOrNull(pickField(normalized, ['registration_start_date'])),
    registrationDeadline: regDeadline,
    eventStartDate: startDate,
    eventEndDate: endDate,
    submissionDeadline: parseIsoOrNull(pickField(normalized, ['submission_deadline'])),
    resultAnnouncementDate: parseIsoOrNull(
      pickField(normalized, ['result_announcement_date', 'result_date']),
    ),
    registrationUrl: regUrl,
    officialRegistrationUrl: regUrl,
    collegeProofSubmissionUrl: collegeProofUrl,
    registrationFee: pickField(normalized, ['registration_fee', 'fee']),
    registrationInstructions: pickField(normalized, ['registration_instructions', 'instructions']),
    mode: parseMode(pickField(normalized, ['mode', 'event_mode'])),
    venue: pickField(normalized, ['venue', 'location']),
    prizeInformation: pickField(normalized, ['prize_information', 'prizes', 'prize']),
    certificateAvailable: parseBoolOrNull(
      pickField(normalized, ['certificate_available', 'certificate']),
    ),
    officialWebsite,
    contactInformation: pickField(normalized, ['contact_information', 'contact']),
    rounds: [],
    scheduleRows: [],
    evidence: [],
    unmappedItems: [],
  };

  return {
    ok: true,
    data,
    notes: `Parsed from spreadsheet row ${rowNumber}.`,
  };
}

export async function parseSpreadsheetEvents(
  buffer: Buffer,
  extension: '.csv' | '.xlsx',
  categories: Array<{ id: string; name: string; slug: string }>,
): Promise<SpreadsheetParseResult> {
  const rowsWithNumbers: Array<{ rowNumber: number; row: Record<string, string> }> = [];

  if (extension === '.csv') {
    let records: Record<string, unknown>[];
    try {
      records = parseCsvSync(buffer, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
        bom: true,
      }) as Record<string, unknown>[];
    } catch {
      throw new HttpError(400, 'INVALID_CSV', 'Unable to parse the uploaded CSV file.');
    }

    records.forEach((rec, idx) => {
      const mapped: Record<string, string> = {};
      for (const [k, v] of Object.entries(rec)) {
        mapped[k] = cellToString(v);
      }
      rowsWithNumbers.push({ rowNumber: idx + 2, row: mapped });
    });
  } else {
    const workbook = new ExcelJS.Workbook();
    try {
      await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
    } catch {
      throw new HttpError(400, 'INVALID_XLSX', 'Unable to read the uploaded XLSX workbook.');
    }

    const sheet = workbook.worksheets[0];
    if (!sheet) {
      throw new HttpError(400, 'EMPTY_WORKBOOK', 'Uploaded Excel workbook has no worksheets.');
    }

    const headers: string[] = [];
    const headerRow = sheet.getRow(1);
    headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      headers[colNumber] = cellToString(cell.value);
    });

    sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      if (rowNumber === 1) return;
      const record: Record<string, string> = {};
      let hasValue = false;
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        const header = headers[colNumber];
        if (!header) return;
        const val = cellToString(cell.value);
        if (val) hasValue = true;
        record[header] = val;
      });
      if (hasValue) {
        rowsWithNumbers.push({ rowNumber, row: record });
      }
    });
  }

  if (rowsWithNumbers.length === 0) {
    throw new HttpError(400, 'EMPTY_SPREADSHEET', 'No event rows were found in the spreadsheet.');
  }

  if (rowsWithNumbers.length > 100) {
    throw new HttpError(
      400,
      'TOO_MANY_ROWS',
      'Spreadsheet imports are limited to 100 event rows per file.',
    );
  }

  const validRows: SpreadsheetParseResult['validRows'] = [];
  const rowErrors: RowValidationError[] = [];

  for (const item of rowsWithNumbers) {
    const result = mapSpreadsheetRow(item.row, item.rowNumber, categories);
    if (result.ok) {
      validRows.push({ rowNumber: item.rowNumber, data: result.data, notes: result.notes });
    } else {
      rowErrors.push(result.error);
    }
  }

  return {
    validRows,
    rowErrors,
    totalRows: rowsWithNumbers.length,
  };
}
