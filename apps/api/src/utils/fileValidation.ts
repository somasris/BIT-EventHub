import path from 'node:path';
import { HttpError } from '../middleware/errorHandler.js';

export type UploadKind = 'pdf' | 'image' | 'spreadsheet';

export interface ValidatedUpload {
  safeFilename: string;
  extension: string;
  mimeType: string;
  buffer: Buffer;
  sizeBytes: number;
}

export function sanitizeFilename(rawName: string): string {
  const base = path.basename(rawName || 'upload');
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  return cleaned.length > 0 ? cleaned : 'upload';
}

function isPdfMagic(buf: Buffer): boolean {
  return buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
}

function isPngMagic(buf: Buffer): boolean {
  return (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  );
}

function isJpegMagic(buf: Buffer): boolean {
  return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}

function isWebpMagic(buf: Buffer): boolean {
  return (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  );
}

function isZipMagic(buf: Buffer): boolean {
  return (
    buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04
  );
}

function looksLikeTextCsv(buf: Buffer): boolean {
  if (buf.length === 0) return false;
  // Reject binary payloads containing NUL bytes
  if (buf.includes(0x00)) return false;
  return true;
}

export function validateUploadedFile(
  file: Express.Multer.File | undefined,
  kind: UploadKind,
): ValidatedUpload {
  if (!file || !file.buffer || file.buffer.length === 0) {
    throw new HttpError(400, 'FILE_REQUIRED', 'Please upload a non-empty file.');
  }

  const safeFilename = sanitizeFilename(file.originalname);
  const ext = path.extname(safeFilename).toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  if (kind === 'pdf') {
    if (ext !== '.pdf' || (mime !== 'application/pdf' && mime !== 'application/x-pdf')) {
      throw new HttpError(400, 'INVALID_FILE_TYPE', 'Only PDF (.pdf) documents are supported.');
    }
    if (!isPdfMagic(file.buffer)) {
      throw new HttpError(
        400,
        'INVALID_FILE_CONTENT',
        'Uploaded file does not match a valid PDF header.',
      );
    }
    return {
      safeFilename,
      extension: ext,
      mimeType: 'application/pdf',
      buffer: file.buffer,
      sizeBytes: file.buffer.length,
    };
  }

  if (kind === 'image') {
    const allowedExts = new Set(['.jpg', '.jpeg', '.png', '.webp']);
    const allowedMimes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
    if (!allowedExts.has(ext) || !allowedMimes.has(mime)) {
      throw new HttpError(
        400,
        'INVALID_FILE_TYPE',
        'Only JPG, JPEG, PNG, and WEBP images are supported.',
      );
    }

    const matchesJpg = (ext === '.jpg' || ext === '.jpeg') && isJpegMagic(file.buffer);
    const matchesPng = ext === '.png' && isPngMagic(file.buffer);
    const matchesWebp = ext === '.webp' && isWebpMagic(file.buffer);

    if (!matchesJpg && !matchesPng && !matchesWebp) {
      throw new HttpError(
        400,
        'INVALID_FILE_CONTENT',
        'Uploaded image content does not match its declared image format.',
      );
    }

    return {
      safeFilename,
      extension: ext,
      mimeType: ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg',
      buffer: file.buffer,
      sizeBytes: file.buffer.length,
    };
  }

  // spreadsheet (.csv or .xlsx)
  if (ext === '.csv') {
    const allowedCsvMimes = new Set([
      'text/csv',
      'application/csv',
      'text/plain',
      'application/vnd.ms-excel',
    ]);
    if (!allowedCsvMimes.has(mime) || !looksLikeTextCsv(file.buffer)) {
      throw new HttpError(400, 'INVALID_FILE_CONTENT', 'Uploaded CSV file is invalid or binary.');
    }
    return {
      safeFilename,
      extension: '.csv',
      mimeType: 'text/csv',
      buffer: file.buffer,
      sizeBytes: file.buffer.length,
    };
  }

  if (ext === '.xlsx') {
    const allowedXlsxMimes = new Set([
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/octet-stream',
    ]);
    if (!allowedXlsxMimes.has(mime) || !isZipMagic(file.buffer)) {
      throw new HttpError(
        400,
        'INVALID_FILE_CONTENT',
        'Uploaded XLSX file does not match a valid Excel workbook signature.',
      );
    }
    return {
      safeFilename,
      extension: '.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: file.buffer,
      sizeBytes: file.buffer.length,
    };
  }

  throw new HttpError(
    400,
    'INVALID_FILE_TYPE',
    'Only CSV (.csv) and Excel (.xlsx) files are supported.',
  );
}
