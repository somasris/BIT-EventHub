import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { env } from '../config/env.js';
import { HttpError } from './errorHandler.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.EXTRACTION_MAX_FILE_BYTES,
    files: 1,
  },
});

export function singleFileUpload(fieldName = 'file') {
  const middleware = upload.single(fieldName);

  return (req: Request, res: Response, next: NextFunction): void => {
    middleware(req, res, (err: unknown) => {
      if (!err) {
        next();
        return;
      }

      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          const maxMb = Math.round(env.EXTRACTION_MAX_FILE_BYTES / (1024 * 1024));
          next(
            new HttpError(
              400,
              'FILE_TOO_LARGE',
              `Uploaded file exceeds the maximum allowed size of ${maxMb} MB.`,
            ),
          );
          return;
        }
        next(new HttpError(400, 'UPLOAD_ERROR', err.message));
        return;
      }

      next(err);
    });
  };
}
