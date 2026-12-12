import type { Request, Response } from 'express';
import { getRequestAuth, requireRequestAuth } from '../../middleware/auth.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { getRequestMeta } from '../../utils/requestMeta.js';
import { getAccessibleUploadedAsset, storeValidatedUpload } from './uploads.service.js';

function getParamId(req: Request): string {
  const id = req.params.id;
  return Array.isArray(id) ? (id[0] ?? '') : (id ?? '');
}

export function createUploadsController(getDb: () => AppDbClient) {
  return {
    async uploadAchievementProof(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const asset = await storeValidatedUpload(
        getDb(),
        auth.user.id,
        'ACHIEVEMENT_PROOF',
        req.file,
        getRequestMeta(req),
      );
      sendSuccess(res, { asset }, 201);
    },

    async uploadExperienceImage(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const asset = await storeValidatedUpload(
        getDb(),
        auth.user.id,
        'EXPERIENCE_IMAGE',
        req.file,
        getRequestMeta(req),
      );
      sendSuccess(res, { asset }, 201);
    },

    async serveAsset(req: Request, res: Response): Promise<void> {
      const asset = await getAccessibleUploadedAsset(getDb(), getParamId(req), getRequestAuth(res));
      res.setHeader('Content-Type', asset.mimeType);
      res.setHeader('Content-Length', String(asset.sizeBytes));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none';");
      res.setHeader('Content-Disposition', `inline; filename="${asset.originalFilename}"`);
      res.setHeader(
        'Cache-Control',
        asset.isPubliclyCacheable ? 'public, max-age=300' : 'private, no-store',
      );
      res.status(200).send(asset.data);
    },
  };
}
