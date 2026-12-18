import type {
  ExtractTextRequest,
  ExtractUrlRequest,
  ExtractionHistoryQuery,
  SaveExtractionDraftInput,
} from '@bit-event-hub/shared';
import type { Request, Response } from 'express';
import { requireRequestAuth } from '../../middleware/auth.middleware.js';
import { getValidatedQuery } from '../../middleware/validate.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { getRequestId, getRequestMeta } from '../../utils/requestMeta.js';
import {
  discardExtraction,
  extractFromEmailText,
  extractFromImageUpload,
  extractFromPdfUpload,
  extractFromUrl,
  findDuplicateEvents,
  getExtractionDetail,
  importFromSpreadsheet,
  listExtractions,
  retryExtraction,
  saveExtractionAsDraft,
  type ExtractionServiceDeps,
} from './extraction.service.js';

function getParamId(req: Request): string {
  const id = req.params.id;
  return Array.isArray(id) ? (id[0] ?? '') : (id ?? '');
}

export function createExtractionController(getDb: () => AppDbClient, deps: ExtractionServiceDeps) {
  return {
    status(_req: Request, res: Response): void {
      const provider =
        deps.aiProvider.provider ?? deps.aiProvider.name.split(':')[0] ?? 'unconfigured';
      const primaryModel =
        deps.aiProvider.primaryModel ??
        (deps.aiProvider.name.includes(':')
          ? deps.aiProvider.name.split(':').slice(1).join(':')
          : null);
      sendSuccess(
        res,
        {
          aiConfigured: deps.aiProvider.isConfigured,
          providerName: deps.aiProvider.name,
          provider,
          primaryModel,
          fallbackModels: deps.aiProvider.fallbackModels ?? [],
        },
        200,
        getRequestId(res),
      );
    },

    async submitText(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as ExtractTextRequest;
      const result = await extractFromEmailText(
        getDb(),
        deps,
        auth.user.id,
        input,
        getRequestMeta(req, res),
      );
      sendSuccess(res, result, 201, getRequestId(res));
    },

    async submitPdf(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const result = await extractFromPdfUpload(
        getDb(),
        deps,
        auth.user.id,
        req.file,
        getRequestMeta(req, res),
      );
      sendSuccess(res, result, 201, getRequestId(res));
    },

    async submitImage(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const result = await extractFromImageUpload(
        getDb(),
        deps,
        auth.user.id,
        req.file,
        getRequestMeta(req, res),
      );
      sendSuccess(res, result, 201, getRequestId(res));
    },

    async submitUrl(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as ExtractUrlRequest;
      const result = await extractFromUrl(
        getDb(),
        deps,
        auth.user.id,
        input.url,
        getRequestMeta(req, res),
      );
      sendSuccess(res, result, 201, getRequestId(res));
    },

    async submitSpreadsheet(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const result = await importFromSpreadsheet(
        getDb(),
        auth.user.id,
        req.file,
        getRequestMeta(req, res),
      );
      sendSuccess(res, result, 201, getRequestId(res));
    },

    async history(_req: Request, res: Response): Promise<void> {
      const query = getValidatedQuery<ExtractionHistoryQuery>(res);
      const result = await listExtractions(getDb(), query);
      sendSuccess(res, result);
    },

    async detail(req: Request, res: Response): Promise<void> {
      const result = await getExtractionDetail(getDb(), getParamId(req));
      sendSuccess(res, result);
    },

    async checkDuplicates(req: Request, res: Response): Promise<void> {
      const body = req.body as {
        title?: string | null;
        organiser?: string | null;
        registrationDeadline?: string | null;
        eventStartDate?: string | null;
        registrationUrl?: string | null;
      };
      const duplicates = await findDuplicateEvents(getDb(), body);
      sendSuccess(res, { duplicates });
    },

    async saveDraft(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as SaveExtractionDraftInput;
      const result = await saveExtractionAsDraft(
        getDb(),
        auth.user.id,
        getParamId(req),
        input,
        getRequestMeta(req),
      );

      if (result.duplicates && result.duplicates.length > 0) {
        res.status(409).json({
          success: false,
          error: {
            code: 'DUPLICATE_EVENT_WARNING',
            message: 'Potential duplicate events detected. Review matches before saving.',
            details: result.duplicates.map((d) => ({
              field: d.id,
              message: `${d.title} (${d.status}) — ${d.matchReasons.join(', ')}`,
              code: d.slug,
            })),
          },
          data: { duplicates: result.duplicates },
          meta: { timestamp: new Date().toISOString() },
        });
        return;
      }

      sendSuccess(
        res,
        {
          extraction: result.extraction,
          event: result.event,
          message: 'Saved as unpublished event draft.',
        },
        201,
      );
    },

    async discard(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const extraction = await discardExtraction(
        getDb(),
        auth.user.id,
        getParamId(req),
        getRequestMeta(req),
      );
      sendSuccess(res, { extraction, message: 'Extraction discarded.' });
    },

    async retry(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const extraction = await retryExtraction(
        getDb(),
        deps,
        auth.user.id,
        getParamId(req),
        getRequestMeta(req, res),
      );
      sendSuccess(res, { extraction }, 200, getRequestId(res));
    },
  };
}
