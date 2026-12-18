import type {
  AiExtractionResponse,
  DuplicateMatchDto,
  EventDto,
  EventExtractionDto,
  ExtractionHistoryQuery,
  ExtractionSourceType,
  PaginationMeta,
  RowValidationError,
  SaveExtractionDraftInput,
} from '@bit-event-hub/shared';
import path from 'node:path';
import type { Prisma } from '../../generated/prisma/client.js';
import { env } from '../../config/env.js';
import { HttpError } from '../../middleware/errorHandler.js';
import type {
  AiExtractionExecutionResult,
  AiExtractionProvider,
  AiImageExtractionInput,
  AiTextExtractionInput,
} from '../../services/ai/aiExtraction.service.js';
import { recordAuditLog } from '../../services/audit.service.js';
import type { OcrProvider } from '../../services/extraction/ocrParser.service.js';
import { postProcessExtractionCandidate } from '../../services/extraction/extractionPostProcessor.js';
import { extractPdfContent } from '../../services/extraction/pdfParser.service.js';
import { parseSpreadsheetEvents } from '../../services/extraction/spreadsheetParser.service.js';
import {
  fetchSafeEventUrl,
  type UrlFetchDeps,
} from '../../services/extraction/urlFetcher.service.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import {
  resolveCategoryForExtraction,
  summarizeExtractedFields,
  toEventExtractionDto,
} from '../../utils/extractionMapper.js';
import { validateUploadedFile } from '../../utils/fileValidation.js';
import type { RequestMeta } from '../../utils/requestMeta.js';
import { ensureDefaultCategories } from '../events/categories.service.js';
import { createEvent } from '../events/events.service.js';

const EXTRACTION_INCLUDE = {
  source: true,
  draftEvent: {
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
    },
  },
} as const;

export interface ExtractionSubmissionResult {
  sourceId: string;
  extractions: EventExtractionDto[];
  rowErrors: RowValidationError[];
}

export interface ExtractionHistoryResult {
  items: EventExtractionDto[];
  pagination: PaginationMeta;
}

export interface SaveExtractionDraftResult {
  extraction: EventExtractionDto;
  event: EventDto;
  duplicates?: DuplicateMatchDto[];
}

export interface ExtractionServiceDeps {
  aiProvider: AiExtractionProvider;
  ocrProvider: OcrProvider;
  urlFetchDeps?: UrlFetchDeps;
}

function normalizeUrlForMatch(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url.trim());
    return `${u.hostname.toLowerCase()}${u.pathname.replace(/\/+$/, '').toLowerCase()}`;
  } catch {
    return url.trim().toLowerCase();
  }
}

function tokenizeTitle(title: string): Set<string> {
  return new Set(
    title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3),
  );
}

function computeTitleSimilarity(a: string, b: string): number {
  const normA = a.trim().toLowerCase();
  const normB = b.trim().toLowerCase();
  if (normA === normB) return 1;
  const tokA = tokenizeTitle(normA);
  const tokB = tokenizeTitle(normB);
  if (tokA.size === 0 || tokB.size === 0) return 0;
  let intersection = 0;
  for (const t of tokA) {
    if (tokB.has(t)) intersection += 1;
  }
  return intersection / Math.max(tokA.size, tokB.size);
}

function datesWithinDays(a: Date | null, bIso: string | null | undefined, days = 2): boolean {
  if (!a || !bIso) return false;
  const b = new Date(bIso);
  if (Number.isNaN(b.getTime())) return false;
  return Math.abs(a.getTime() - b.getTime()) <= days * 24 * 60 * 60 * 1000;
}

export async function findDuplicateEvents(
  db: AppDbClient,
  candidate: {
    title?: string | null;
    organiser?: string | null;
    registrationDeadline?: string | null;
    eventStartDate?: string | null;
    registrationUrl?: string | null;
    officialRegistrationUrl?: string | null;
  },
): Promise<DuplicateMatchDto[]> {
  const events = await db.event.findMany({
    orderBy: [{ createdAt: 'desc' }],
    take: 250,
  });

  const targetUrl = normalizeUrlForMatch(
    candidate.officialRegistrationUrl ?? candidate.registrationUrl,
  );
  const targetTitle = candidate.title?.trim() ?? '';
  const targetOrganiser = candidate.organiser?.trim().toLowerCase() ?? '';
  const matches: DuplicateMatchDto[] = [];

  for (const existing of events) {
    const reasons: string[] = [];
    const existingUrl = normalizeUrlForMatch(
      existing.officialRegistrationUrl ?? existing.registrationUrl,
    );

    if (targetUrl && existingUrl && targetUrl === existingUrl) {
      reasons.push('Same registration URL');
    }

    if (targetTitle.length >= 3) {
      const sim = computeTitleSimilarity(targetTitle, existing.title);
      if (sim >= 0.7) {
        reasons.push('Similar event title');
      }
    }

    if (
      targetOrganiser &&
      existing.organiser.trim().toLowerCase() === targetOrganiser &&
      (datesWithinDays(existing.eventStartDate, candidate.eventStartDate) ||
        datesWithinDays(existing.registrationDeadline, candidate.registrationDeadline))
    ) {
      reasons.push('Same organiser & overlapping dates');
    }

    if (reasons.length > 0) {
      matches.push({
        id: existing.id,
        title: existing.title,
        slug: existing.slug,
        status: existing.status,
        organiser: existing.organiser,
        registrationDeadline: existing.registrationDeadline
          ? existing.registrationDeadline.toISOString()
          : null,
        eventStartDate: existing.eventStartDate ? existing.eventStartDate.toISOString() : null,
        registrationUrl: existing.registrationUrl ?? existing.officialRegistrationUrl ?? null,
        officialRegistrationUrl:
          existing.officialRegistrationUrl ?? existing.registrationUrl ?? null,
        matchReasons: reasons,
      });
    }
  }

  return matches.slice(0, 5);
}

const IMAGE_OCR_WITH_VISION_TIMEOUT_MS = 10000;

function logExtractionFailure(details: {
  requestId?: string;
  stage: string;
  sourceType: ExtractionSourceType;
  providerName: string;
  elapsedMs: number;
  err: unknown;
}): void {
  if (env.NODE_ENV === 'test') {
    return;
  }
  const errorCategory =
    details.err instanceof HttpError
      ? details.err.code
      : details.err instanceof Error
        ? details.err.name
        : 'UNKNOWN_ERROR';
  const httpStatus = details.err instanceof HttpError ? details.err.statusCode : null;
  const safeMessage =
    details.err instanceof Error
      ? details.err.message.slice(0, 240)
      : 'Unexpected extraction error';

  console.error(
    `[EXTRACTION_FAILED] ${JSON.stringify({
      requestId: details.requestId ?? null,
      stage: details.stage,
      sourceType: details.sourceType,
      providerName: details.providerName,
      elapsedMs: details.elapsedMs,
      httpStatus,
      errorCategory,
      message: safeMessage,
    })}`,
  );
}

async function recognizeImageWithTimeout(
  ocrProvider: OcrProvider,
  buffer: Buffer,
  timeoutMs: number,
): Promise<{ text: string; confidence: number | null }> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      ocrProvider.recognize(buffer),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`OCR timed out after ${Math.round(timeoutMs / 1000)}s.`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function executeTextWithMeta(
  aiProvider: AiExtractionProvider,
  input: AiTextExtractionInput,
): Promise<AiExtractionExecutionResult> {
  if (aiProvider.extractFromTextWithMeta) {
    return aiProvider.extractFromTextWithMeta(input);
  }
  const response = await aiProvider.extractFromText(input);
  return {
    response,
    providerName: aiProvider.name,
    model: aiProvider.primaryModel ?? aiProvider.name,
    fallbackAttempted: false,
  };
}

async function executeImageWithMeta(
  aiProvider: AiExtractionProvider,
  input: AiImageExtractionInput,
): Promise<AiExtractionExecutionResult> {
  if (aiProvider.extractFromImageWithMeta) {
    return aiProvider.extractFromImageWithMeta(input);
  }
  if (!aiProvider.extractFromImage) {
    throw new HttpError(
      503,
      'AI_PROVIDER_NOT_CONFIGURED',
      'Image extraction is not supported by the configured AI provider.',
    );
  }
  const response = await aiProvider.extractFromImage(input);
  return {
    response,
    providerName: aiProvider.name,
    model: aiProvider.primaryModel ?? aiProvider.name,
    fallbackAttempted: false,
  };
}

async function runTextAiExtraction(
  db: AppDbClient,
  deps: ExtractionServiceDeps,
  actorId: string,
  sourceParams: {
    sourceType: ExtractionSourceType;
    sourceLabel?: string | null;
    originalFilename?: string | null;
    submittedUrl?: string | null;
    mimeType?: string | null;
    fileSizeBytes?: number | null;
    rawText: string;
  },
  meta: RequestMeta,
): Promise<ExtractionSubmissionResult> {
  await ensureDefaultCategories(db);
  const categories = await db.eventCategory.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });
  const catOptions = categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug }));

  const source = await db.eventSource.create({
    data: {
      sourceType: sourceParams.sourceType,
      sourceLabel: sourceParams.sourceLabel ?? null,
      originalFilename: sourceParams.originalFilename ?? null,
      submittedUrl: sourceParams.submittedUrl ?? null,
      mimeType: sourceParams.mimeType ?? null,
      fileSizeBytes: sourceParams.fileSizeBytes ?? null,
      rawText: sourceParams.rawText,
      rawTextPreview: sourceParams.rawText.slice(0, 1200),
      submittedById: actorId,
    },
  });

  let aiResponse: AiExtractionResponse | null = null;
  let resolvedProviderName = deps.aiProvider.name;
  let fallbackAttempted = false;
  let failureMessage: string | null = null;
  const stage = `ai_text_extraction:${sourceParams.sourceType.toLowerCase()}`;
  const aiStart = Date.now();

  try {
    const execution = await executeTextWithMeta(deps.aiProvider, {
      rawText: sourceParams.rawText,
      sourceType: sourceParams.sourceType,
      categories: catOptions,
      requestId: meta.requestId,
      stage,
    });
    aiResponse = execution.response;
    resolvedProviderName = execution.providerName;
    fallbackAttempted = execution.fallbackAttempted;
  } catch (err) {
    failureMessage =
      err instanceof Error ? err.message : 'AI extraction failed due to an unexpected error.';
    logExtractionFailure({
      requestId: meta.requestId,
      stage,
      sourceType: sourceParams.sourceType,
      providerName: resolvedProviderName,
      elapsedMs: Date.now() - aiStart,
      err,
    });
  }

  const createdRecords = await db.$transaction(async (tx) => {
    const records: EventExtractionDto[] = [];

    if (aiResponse && aiResponse.events.length > 0) {
      for (let i = 0; i < aiResponse.events.length; i += 1) {
        const candidate = aiResponse.events[i]!;
        const postProcessed = postProcessExtractionCandidate(candidate, sourceParams.rawText);
        const resolvedData = resolveCategoryForExtraction(postProcessed.data, catOptions);
        const { identifiedFields, missingFields } = summarizeExtractedFields(resolvedData);

        const record = await tx.eventExtraction.create({
          data: {
            sourceId: source.id,
            candidateIndex: i,
            status: 'NEEDS_REVIEW',
            providerName: resolvedProviderName,
            extractedData: resolvedData as unknown as Prisma.InputJsonValue,
            identifiedFields,
            missingFields,
            uncertainFields: postProcessed.uncertainFields as unknown as Prisma.InputJsonValue,
            evidence: postProcessed.evidence as unknown as Prisma.InputJsonValue,
            confidence: candidate.confidence as unknown as Prisma.InputJsonValue,
            notes: candidate.notes ?? null,
          },
          include: EXTRACTION_INCLUDE,
        });
        records.push(toEventExtractionDto(record));
      }
    } else {
      const failedRecord = await tx.eventExtraction.create({
        data: {
          sourceId: source.id,
          candidateIndex: 0,
          status: 'FAILED',
          providerName: resolvedProviderName,
          errorMessage: failureMessage ?? 'Unable to extract event fields.',
          identifiedFields: [],
          missingFields: [],
        },
        include: EXTRACTION_INCLUDE,
      });
      records.push(toEventExtractionDto(failedRecord));
    }

    await recordAuditLog(tx, {
      actorId,
      action: aiResponse ? 'EXTRACTION_COMPLETED' : 'EXTRACTION_FAILED',
      entityType: 'EventSource',
      entityId: source.id,
      metadata: {
        sourceType: sourceParams.sourceType,
        candidateCount: records.length,
        provider: resolvedProviderName,
        fallbackAttempted,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return records;
  });

  return {
    sourceId: source.id,
    extractions: createdRecords,
    rowErrors: [],
  };
}

export async function extractFromEmailText(
  db: AppDbClient,
  deps: ExtractionServiceDeps,
  actorId: string,
  input: { rawText: string; sourceLabel?: string },
  meta: RequestMeta,
): Promise<ExtractionSubmissionResult> {
  return runTextAiExtraction(
    db,
    deps,
    actorId,
    {
      sourceType: 'EMAIL_TEXT',
      sourceLabel: input.sourceLabel ?? 'Pasted announcement',
      rawText: input.rawText,
    },
    meta,
  );
}

export async function extractFromPdfUpload(
  db: AppDbClient,
  deps: ExtractionServiceDeps,
  actorId: string,
  file: Express.Multer.File | undefined,
  meta: RequestMeta,
): Promise<ExtractionSubmissionResult> {
  const validated = validateUploadedFile(file, 'pdf');
  const pdfResult = await extractPdfContent(validated.buffer, deps.ocrProvider);

  return runTextAiExtraction(
    db,
    deps,
    actorId,
    {
      sourceType: 'PDF_UPLOAD',
      sourceLabel: `${pdfResult.totalPages} page PDF${pdfResult.usedOcrFallback ? ' (OCR)' : ''}`,
      originalFilename: validated.safeFilename,
      mimeType: validated.mimeType,
      fileSizeBytes: validated.sizeBytes,
      rawText: pdfResult.text,
    },
    meta,
  );
}

export async function extractFromImageUpload(
  db: AppDbClient,
  deps: ExtractionServiceDeps,
  actorId: string,
  file: Express.Multer.File | undefined,
  meta: RequestMeta,
): Promise<ExtractionSubmissionResult> {
  const validated = validateUploadedFile(file, 'image');
  await ensureDefaultCategories(db);
  const categories = await db.eventCategory.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });
  const catOptions = categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug }));

  let ocrText = '';
  let ocrError: string | null = null;
  const hasVisionAi = Boolean(deps.aiProvider.isConfigured && deps.aiProvider.extractFromImage);
  const ocrStart = Date.now();
  try {
    const ocr = hasVisionAi
      ? await recognizeImageWithTimeout(
          deps.ocrProvider,
          validated.buffer,
          IMAGE_OCR_WITH_VISION_TIMEOUT_MS,
        )
      : await deps.ocrProvider.recognize(validated.buffer);
    ocrText = ocr.text;
  } catch (err) {
    ocrError = err instanceof Error ? err.message : 'OCR processing failed.';
    logExtractionFailure({
      requestId: meta.requestId,
      stage: 'image_ocr',
      sourceType: 'IMAGE_POSTER',
      providerName: 'tesseract-ocr',
      elapsedMs: Date.now() - ocrStart,
      err,
    });
  }

  const rawText =
    ocrText.trim().length > 0
      ? ocrText.trim()
      : '[Image poster uploaded; OCR did not extract readable text]';

  const source = await db.eventSource.create({
    data: {
      sourceType: 'IMAGE_POSTER',
      sourceLabel: validated.safeFilename,
      originalFilename: validated.safeFilename,
      mimeType: validated.mimeType,
      fileSizeBytes: validated.sizeBytes,
      rawText,
      rawTextPreview: rawText.slice(0, 1200),
      submittedById: actorId,
    },
  });

  let aiResponse: AiExtractionResponse | null = null;
  let resolvedProviderName = deps.aiProvider.name;
  let fallbackAttempted = false;
  let failureMessage: string | null = null;
  const aiStage = hasVisionAi ? 'ai_image_extraction' : 'ai_image_ocr_text_extraction';
  const aiStart = Date.now();

  try {
    if (hasVisionAi && deps.aiProvider.extractFromImage) {
      const execution = await executeImageWithMeta(deps.aiProvider, {
        imageBuffer: validated.buffer,
        mimeType: validated.mimeType,
        ocrText: ocrText || undefined,
        categories: catOptions,
        requestId: meta.requestId,
        stage: aiStage,
      });
      aiResponse = execution.response;
      resolvedProviderName = execution.providerName;
      fallbackAttempted = execution.fallbackAttempted;
    } else if (ocrText.trim().length >= 20) {
      const execution = await executeTextWithMeta(deps.aiProvider, {
        rawText: ocrText,
        sourceType: 'IMAGE_POSTER',
        categories: catOptions,
        requestId: meta.requestId,
        stage: aiStage,
      });
      aiResponse = execution.response;
      resolvedProviderName = execution.providerName;
      fallbackAttempted = execution.fallbackAttempted;
    } else {
      throw new HttpError(
        422,
        'IMAGE_UNREADABLE',
        ocrError ||
          'No readable text could be extracted from the uploaded image and vision AI is not configured.',
      );
    }
  } catch (err) {
    failureMessage =
      err instanceof Error ? err.message : 'Unable to extract event details from poster image.';
    logExtractionFailure({
      requestId: meta.requestId,
      stage: aiStage,
      sourceType: 'IMAGE_POSTER',
      providerName: resolvedProviderName,
      elapsedMs: Date.now() - aiStart,
      err,
    });
  }

  const createdRecords = await db.$transaction(async (tx) => {
    const records: EventExtractionDto[] = [];

    if (aiResponse && aiResponse.events.length > 0) {
      for (let i = 0; i < aiResponse.events.length; i += 1) {
        const candidate = aiResponse.events[i]!;
        const postProcessed = postProcessExtractionCandidate(candidate, ocrText);
        const resolvedData = resolveCategoryForExtraction(postProcessed.data, catOptions);
        const { identifiedFields, missingFields } = summarizeExtractedFields(resolvedData);
        const record = await tx.eventExtraction.create({
          data: {
            sourceId: source.id,
            candidateIndex: i,
            status: 'NEEDS_REVIEW',
            providerName: resolvedProviderName,
            extractedData: resolvedData as unknown as Prisma.InputJsonValue,
            identifiedFields,
            missingFields,
            uncertainFields: postProcessed.uncertainFields as unknown as Prisma.InputJsonValue,
            evidence: postProcessed.evidence as unknown as Prisma.InputJsonValue,
            confidence: candidate.confidence as unknown as Prisma.InputJsonValue,
            notes: candidate.notes ?? null,
          },
          include: EXTRACTION_INCLUDE,
        });
        records.push(toEventExtractionDto(record));
      }
    } else {
      const failedRecord = await tx.eventExtraction.create({
        data: {
          sourceId: source.id,
          candidateIndex: 0,
          status: 'FAILED',
          providerName: resolvedProviderName,
          errorMessage: failureMessage ?? 'Image extraction failed.',
          identifiedFields: [],
          missingFields: [],
        },
        include: EXTRACTION_INCLUDE,
      });
      records.push(toEventExtractionDto(failedRecord));
    }

    await recordAuditLog(tx, {
      actorId,
      action: aiResponse ? 'EXTRACTION_COMPLETED' : 'EXTRACTION_FAILED',
      entityType: 'EventSource',
      entityId: source.id,
      metadata: {
        sourceType: 'IMAGE_POSTER',
        filename: validated.safeFilename,
        provider: resolvedProviderName,
        fallbackAttempted,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return records;
  });

  return {
    sourceId: source.id,
    extractions: createdRecords,
    rowErrors: [],
  };
}

export async function extractFromUrl(
  db: AppDbClient,
  deps: ExtractionServiceDeps,
  actorId: string,
  rawUrl: string,
  meta: RequestMeta,
): Promise<ExtractionSubmissionResult> {
  const fetched = await fetchSafeEventUrl(rawUrl, deps.urlFetchDeps);

  return runTextAiExtraction(
    db,
    deps,
    actorId,
    {
      sourceType: 'URL',
      sourceLabel: fetched.title ?? fetched.finalUrl,
      submittedUrl: fetched.finalUrl,
      rawText: fetched.extractedText,
    },
    meta,
  );
}

export async function importFromSpreadsheet(
  db: AppDbClient,
  actorId: string,
  file: Express.Multer.File | undefined,
  meta: RequestMeta,
): Promise<ExtractionSubmissionResult> {
  const validated = validateUploadedFile(file, 'spreadsheet');
  await ensureDefaultCategories(db);
  const categories = await db.eventCategory.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });
  const catOptions = categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug }));

  const ext = path.extname(validated.safeFilename).toLowerCase() as '.csv' | '.xlsx';
  const sourceType: ExtractionSourceType = ext === '.csv' ? 'CSV_IMPORT' : 'XLSX_IMPORT';

  const parsed = await parseSpreadsheetEvents(validated.buffer, ext, catOptions);

  const source = await db.eventSource.create({
    data: {
      sourceType,
      sourceLabel: `${parsed.validRows.length}/${parsed.totalRows} valid rows`,
      originalFilename: validated.safeFilename,
      mimeType: validated.mimeType,
      fileSizeBytes: validated.sizeBytes,
      rawText: `Imported ${parsed.totalRows} spreadsheet rows (${parsed.validRows.length} valid, ${parsed.rowErrors.length} invalid).`,
      rawTextPreview: `Imported ${parsed.totalRows} rows from ${validated.safeFilename}.`,
      rowErrors: parsed.rowErrors as unknown as Prisma.InputJsonValue,
      submittedById: actorId,
    },
  });

  const createdRecords = await db.$transaction(async (tx) => {
    const records: EventExtractionDto[] = [];

    for (let i = 0; i < parsed.validRows.length; i += 1) {
      const row = parsed.validRows[i]!;
      const resolved = resolveCategoryForExtraction(row.data, catOptions);
      const { identifiedFields, missingFields } = summarizeExtractedFields(resolved);
      const record = await tx.eventExtraction.create({
        data: {
          sourceId: source.id,
          candidateIndex: i,
          status: 'NEEDS_REVIEW',
          providerName: 'spreadsheet-parser',
          extractedData: resolved as unknown as Prisma.InputJsonValue,
          identifiedFields,
          missingFields,
          uncertainFields: [] as unknown as Prisma.InputJsonValue,
          confidence: {} as unknown as Prisma.InputJsonValue,
          notes: row.notes,
        },
        include: EXTRACTION_INCLUDE,
      });
      records.push(toEventExtractionDto(record));
    }

    if (records.length === 0) {
      const failedRecord = await tx.eventExtraction.create({
        data: {
          sourceId: source.id,
          candidateIndex: 0,
          status: 'FAILED',
          providerName: 'spreadsheet-parser',
          errorMessage: 'No valid event rows were found in the uploaded spreadsheet.',
          identifiedFields: [],
          missingFields: [],
        },
        include: EXTRACTION_INCLUDE,
      });
      records.push(toEventExtractionDto(failedRecord));
    }

    await recordAuditLog(tx, {
      actorId,
      action: 'SPREADSHEET_IMPORTED',
      entityType: 'EventSource',
      entityId: source.id,
      metadata: {
        sourceType,
        filename: validated.safeFilename,
        validCount: parsed.validRows.length,
        errorCount: parsed.rowErrors.length,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return records;
  });

  return {
    sourceId: source.id,
    extractions: createdRecords,
    rowErrors: parsed.rowErrors,
  };
}

export async function listExtractions(
  db: AppDbClient,
  query: ExtractionHistoryQuery,
): Promise<ExtractionHistoryResult> {
  const where: Prisma.EventExtractionWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.sourceType ? { source: { sourceType: query.sourceType } } : {}),
    ...(query.search
      ? {
          OR: [
            { source: { originalFilename: { contains: query.search, mode: 'insensitive' } } },
            { source: { submittedUrl: { contains: query.search, mode: 'insensitive' } } },
            { source: { sourceLabel: { contains: query.search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.pageSize;

  const [items, totalItems] = await Promise.all([
    db.eventExtraction.findMany({
      where,
      include: EXTRACTION_INCLUDE,
      orderBy: [{ createdAt: 'desc' }],
      skip,
      take: query.pageSize,
    }),
    db.eventExtraction.count({ where }),
  ]);

  return {
    items: items.map(toEventExtractionDto),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / query.pageSize),
    },
  };
}

export async function getExtractionDetail(
  db: AppDbClient,
  extractionId: string,
): Promise<{ extraction: EventExtractionDto; duplicates: DuplicateMatchDto[] }> {
  const record = await db.eventExtraction.findUnique({
    where: { id: extractionId },
    include: EXTRACTION_INCLUDE,
  });

  if (!record) {
    throw new HttpError(404, 'EXTRACTION_NOT_FOUND', 'Extraction record was not found.');
  }

  const dto = toEventExtractionDto(record);
  const duplicates = dto.extractedData
    ? await findDuplicateEvents(db, {
        title: dto.extractedData.title,
        organiser: dto.extractedData.organiser,
        registrationDeadline: dto.extractedData.registrationDeadline,
        eventStartDate: dto.extractedData.eventStartDate,
        registrationUrl: dto.extractedData.registrationUrl,
        officialRegistrationUrl: dto.extractedData.officialRegistrationUrl,
      })
    : [];

  return { extraction: dto, duplicates };
}

export async function saveExtractionAsDraft(
  db: AppDbClient,
  actorId: string,
  extractionId: string,
  input: SaveExtractionDraftInput,
  meta: RequestMeta,
): Promise<SaveExtractionDraftResult> {
  const existing = await db.eventExtraction.findUnique({
    where: { id: extractionId },
    include: EXTRACTION_INCLUDE,
  });

  if (!existing) {
    throw new HttpError(404, 'EXTRACTION_NOT_FOUND', 'Extraction record was not found.');
  }

  if (existing.status === 'SAVED_AS_DRAFT') {
    throw new HttpError(
      409,
      'EXTRACTION_ALREADY_SAVED',
      'This extraction has already been saved as an event draft.',
    );
  }

  if (existing.status === 'DISCARDED') {
    throw new HttpError(
      409,
      'EXTRACTION_DISCARDED',
      'Discarded extractions cannot be saved as drafts.',
    );
  }

  const { ignoreDuplicates, ...eventFields } = input;
  if (!ignoreDuplicates) {
    const duplicates = await findDuplicateEvents(db, {
      title: eventFields.title,
      organiser: eventFields.organiser,
      registrationDeadline: eventFields.registrationDeadline,
      eventStartDate: eventFields.eventStartDate,
      registrationUrl: eventFields.registrationUrl,
      officialRegistrationUrl: eventFields.officialRegistrationUrl,
    });

    if (duplicates.length > 0) {
      return {
        extraction: toEventExtractionDto(existing),
        event: null as unknown as EventDto,
        duplicates,
      };
    }
  }

  // Strictly create as DRAFT — extraction never auto-publishes
  const createdDraft = await createEvent(
    db,
    actorId,
    {
      ...eventFields,
      status: 'DRAFT',
    },
    meta,
  );

  const now = new Date();
  const updatedExtraction = await db.$transaction(async (tx) => {
    const updated = await tx.eventExtraction.update({
      where: { id: extractionId },
      data: {
        status: 'SAVED_AS_DRAFT',
        draftEventId: createdDraft.id,
        reviewedById: actorId,
        reviewedAt: now,
      },
      include: EXTRACTION_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId,
      action: 'EXTRACTION_SAVED_AS_DRAFT',
      entityType: 'EventExtraction',
      entityId: extractionId,
      metadata: { draftEventId: createdDraft.id, title: createdDraft.title },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return updated;
  });

  return {
    extraction: toEventExtractionDto(updatedExtraction),
    event: createdDraft,
  };
}

export async function discardExtraction(
  db: AppDbClient,
  actorId: string,
  extractionId: string,
  meta: RequestMeta,
): Promise<EventExtractionDto> {
  const existing = await db.eventExtraction.findUnique({
    where: { id: extractionId },
    include: EXTRACTION_INCLUDE,
  });

  if (!existing) {
    throw new HttpError(404, 'EXTRACTION_NOT_FOUND', 'Extraction record was not found.');
  }

  if (existing.status === 'SAVED_AS_DRAFT') {
    throw new HttpError(
      409,
      'EXTRACTION_ALREADY_SAVED',
      'Cannot discard an extraction that has already been saved as a draft.',
    );
  }

  const now = new Date();
  const updated = await db.$transaction(async (tx) => {
    const rec = await tx.eventExtraction.update({
      where: { id: extractionId },
      data: {
        status: 'DISCARDED',
        reviewedById: actorId,
        reviewedAt: now,
      },
      include: EXTRACTION_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId,
      action: 'EXTRACTION_DISCARDED',
      entityType: 'EventExtraction',
      entityId: extractionId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return rec;
  });

  return toEventExtractionDto(updated);
}

export async function retryExtraction(
  db: AppDbClient,
  deps: ExtractionServiceDeps,
  actorId: string,
  extractionId: string,
  meta: RequestMeta,
): Promise<EventExtractionDto> {
  const existing = await db.eventExtraction.findUnique({
    where: { id: extractionId },
    include: EXTRACTION_INCLUDE,
  });

  if (!existing) {
    throw new HttpError(404, 'EXTRACTION_NOT_FOUND', 'Extraction record was not found.');
  }

  if (existing.status !== 'FAILED') {
    throw new HttpError(409, 'INVALID_RETRY_STATE', 'Only failed extraction jobs can be retried.');
  }

  const rawText = existing.source.rawText;
  if (!rawText || rawText.trim().length < 15) {
    throw new HttpError(
      422,
      'NO_SOURCE_TEXT_FOR_RETRY',
      'Original source text is not available for retry. Please re-submit the source.',
    );
  }

  await ensureDefaultCategories(db);
  const categories = await db.eventCategory.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });
  const catOptions = categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug }));

  let aiResponse: AiExtractionResponse | null = null;
  let resolvedProviderName = deps.aiProvider.name;
  let fallbackAttempted = false;
  let failureMessage: string | null = null;
  const retryStage = 'ai_retry_extraction';
  const retryStart = Date.now();

  try {
    const execution = await executeTextWithMeta(deps.aiProvider, {
      rawText,
      sourceType: existing.source.sourceType,
      categories: catOptions,
      requestId: meta.requestId,
      stage: retryStage,
    });
    aiResponse = execution.response;
    resolvedProviderName = execution.providerName;
    fallbackAttempted = execution.fallbackAttempted;
  } catch (err) {
    failureMessage = err instanceof Error ? err.message : 'Retry extraction failed.';
    logExtractionFailure({
      requestId: meta.requestId,
      stage: retryStage,
      sourceType: existing.source.sourceType,
      providerName: resolvedProviderName,
      elapsedMs: Date.now() - retryStart,
      err,
    });
  }

  const updated = await db.$transaction(async (tx) => {
    if (aiResponse && aiResponse.events[0]) {
      const candidate = aiResponse.events[0];
      const postProcessed = postProcessExtractionCandidate(candidate, rawText);
      const resolvedData = resolveCategoryForExtraction(postProcessed.data, catOptions);
      const { identifiedFields, missingFields } = summarizeExtractedFields(resolvedData);

      const rec = await tx.eventExtraction.update({
        where: { id: extractionId },
        data: {
          status: 'NEEDS_REVIEW',
          providerName: resolvedProviderName,
          extractedData: resolvedData as unknown as Prisma.InputJsonValue,
          identifiedFields,
          missingFields,
          uncertainFields: postProcessed.uncertainFields as unknown as Prisma.InputJsonValue,
          evidence: postProcessed.evidence as unknown as Prisma.InputJsonValue,
          confidence: candidate.confidence as unknown as Prisma.InputJsonValue,
          notes: candidate.notes ?? null,
          errorMessage: null,
        },
        include: EXTRACTION_INCLUDE,
      });

      await recordAuditLog(tx, {
        actorId,
        action: 'EXTRACTION_RETRIED_SUCCEEDED',
        entityType: 'EventExtraction',
        entityId: extractionId,
        metadata: { provider: resolvedProviderName, fallbackAttempted },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      return rec;
    }

    const rec = await tx.eventExtraction.update({
      where: { id: extractionId },
      data: {
        status: 'FAILED',
        providerName: resolvedProviderName,
        errorMessage: failureMessage ?? 'Retry failed.',
      },
      include: EXTRACTION_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId,
      action: 'EXTRACTION_RETRIED_FAILED',
      entityType: 'EventExtraction',
      entityId: extractionId,
      metadata: { provider: resolvedProviderName, fallbackAttempted },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return rec;
  });

  return toEventExtractionDto(updated);
}
