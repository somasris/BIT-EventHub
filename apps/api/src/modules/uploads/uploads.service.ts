import {
  ALLOWED_IMAGE_MIME_TYPES,
  ALLOWED_PROOF_MIME_TYPES,
  MAX_ACHIEVEMENT_PROOF_BYTES,
  MAX_EXPERIENCE_IMAGE_BYTES,
  type UploadedAssetDto,
  type UploadedAssetPurpose,
} from '@bit-event-hub/shared';
import type { AuthenticatedContext } from '../../middleware/auth.middleware.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { recordAuditLog } from '../../services/audit.service.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { toUploadedAssetDto } from '../../utils/phase6Mapper.js';
import type { RequestMeta } from '../../utils/requestMeta.js';

function detectSignatureMime(buffer: Buffer): string | null {
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return 'application/pdf';
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

function sanitizeFilename(raw: string): string {
  const base = raw.split(/[\\/]/).pop() ?? 'file';
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  return cleaned || 'uploaded-file';
}

export async function storeValidatedUpload(
  db: AppDbClient,
  ownerId: string,
  purpose: UploadedAssetPurpose,
  file: Express.Multer.File | undefined,
  meta: RequestMeta,
): Promise<UploadedAssetDto> {
  if (!file || !file.buffer) {
    throw new HttpError(400, 'FILE_REQUIRED', 'Please choose a file to upload.');
  }

  if (file.size <= 0 || file.buffer.length === 0) {
    throw new HttpError(400, 'EMPTY_FILE', 'Uploaded file cannot be empty.');
  }

  const maxBytes =
    purpose === 'ACHIEVEMENT_PROOF' ? MAX_ACHIEVEMENT_PROOF_BYTES : MAX_EXPERIENCE_IMAGE_BYTES;
  if (file.size > maxBytes || file.buffer.length > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    throw new HttpError(
      400,
      'FILE_TOO_LARGE',
      `Uploaded file exceeds the maximum allowed size of ${maxMb} MB.`,
    );
  }

  const detectedMime = detectSignatureMime(file.buffer);
  const allowedList: readonly string[] =
    purpose === 'ACHIEVEMENT_PROOF' ? ALLOWED_PROOF_MIME_TYPES : ALLOWED_IMAGE_MIME_TYPES;

  if (!detectedMime || !allowedList.includes(detectedMime)) {
    throw new HttpError(
      400,
      'INVALID_FILE_TYPE',
      purpose === 'ACHIEVEMENT_PROOF'
        ? 'Allowed formats for certificates/proofs are PDF, PNG, JPEG, and WEBP.'
        : 'Allowed image formats are PNG, JPEG, and WEBP.',
    );
  }

  const normalizedDeclared =
    file.mimetype === 'image/jpg' ? 'image/jpeg' : file.mimetype.toLowerCase();
  if (normalizedDeclared && normalizedDeclared !== detectedMime) {
    throw new HttpError(
      400,
      'FILE_CONTENT_MISMATCH',
      'File contents do not match the declared file format.',
    );
  }

  const originalFilename = sanitizeFilename(file.originalname || 'upload');

  const created = await db.uploadedAsset.create({
    data: {
      ownerId,
      purpose,
      originalFilename,
      mimeType: detectedMime,
      sizeBytes: file.buffer.length,
      data: new Uint8Array(file.buffer),
    },
    select: {
      id: true,
      purpose: true,
      originalFilename: true,
      mimeType: true,
      sizeBytes: true,
      createdAt: true,
    },
  });

  await recordAuditLog(db, {
    actorId: ownerId,
    action: 'ASSET_UPLOADED',
    entityType: 'UploadedAsset',
    entityId: created.id,
    metadata: { purpose, mimeType: created.mimeType, sizeBytes: created.sizeBytes },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return toUploadedAssetDto(created);
}

export interface AccessibleAssetResult {
  id: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  data: Buffer;
  isPubliclyCacheable: boolean;
}

export async function getAccessibleUploadedAsset(
  db: AppDbClient,
  assetId: string,
  viewer: AuthenticatedContext | undefined,
): Promise<AccessibleAssetResult> {
  const asset = await db.uploadedAsset.findUnique({
    where: { id: assetId },
    include: {
      achievementProof: {
        select: { id: true, userId: true, visibility: true },
      },
      experienceImage: {
        include: {
          experience: {
            select: { id: true, userId: true, status: true, moderationStatus: true },
          },
        },
      },
    },
  });

  if (!asset) {
    throw new HttpError(404, 'ASSET_NOT_FOUND', 'Requested file was not found.');
  }

  const isOwner = viewer?.user.id === asset.ownerId;
  const isAdmin = viewer?.user.role === 'ADMIN';
  let isPublic = false;

  if (asset.achievementProof) {
    const { visibility, userId } = asset.achievementProof;
    if (visibility === 'PUBLIC') {
      isPublic = true;
    } else if (visibility === 'MEMBER') {
      if (!viewer) {
        throw new HttpError(401, 'UNAUTHORIZED', 'Sign in to view this member certificate.');
      }
    } else {
      // PRIVATE visibility
      if (!viewer) {
        throw new HttpError(401, 'UNAUTHORIZED', 'Authentication required.');
      }
      if (viewer.user.id !== userId && !isAdmin) {
        throw new HttpError(403, 'FORBIDDEN', 'You do not have permission to view this file.');
      }
    }
  } else if (asset.experienceImage?.experience) {
    const exp = asset.experienceImage.experience;
    if (exp.status === 'PUBLISHED' && exp.moderationStatus === 'APPROVED') {
      isPublic = true;
    } else {
      if (!viewer) {
        throw new HttpError(401, 'UNAUTHORIZED', 'Authentication required.');
      }
      if (viewer.user.id !== exp.userId && !isAdmin) {
        throw new HttpError(403, 'FORBIDDEN', 'You do not have permission to view this image.');
      }
    }
  } else {
    // Unlinked pending draft upload
    if (!viewer) {
      throw new HttpError(401, 'UNAUTHORIZED', 'Authentication required.');
    }
    if (!isOwner && !isAdmin) {
      throw new HttpError(403, 'FORBIDDEN', 'You do not have permission to view this file.');
    }
  }

  return {
    id: asset.id,
    originalFilename: asset.originalFilename,
    mimeType: asset.mimeType,
    sizeBytes: asset.sizeBytes,
    data: Buffer.from(asset.data),
    isPubliclyCacheable: isPublic,
  };
}
