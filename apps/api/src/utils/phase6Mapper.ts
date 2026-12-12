import type { AchievementDto, ExperienceDto, UploadedAssetDto } from '@bit-event-hub/shared';
import { env } from '../config/env.js';
import type {
  Achievement,
  Event,
  Experience,
  ExperienceImage,
  MemberProfile,
  Participation,
  UploadedAsset,
  User,
} from '../generated/prisma/client.js';

export type UploadedAssetMetadata = Pick<
  UploadedAsset,
  'id' | 'purpose' | 'originalFilename' | 'mimeType' | 'sizeBytes' | 'createdAt'
>;

export type Phase6UserSummary = Pick<User, 'id' | 'name'> & {
  profile: Pick<MemberProfile, 'department' | 'yearOfStudy'> | null;
};

export type AchievementWithRelations = Achievement & {
  user?: Phase6UserSummary;
  event: Pick<Event, 'id' | 'title' | 'slug' | 'status'> | null;
  proofFile: UploadedAssetMetadata | null;
};

export type ExperienceWithRelations = Experience & {
  user: Phase6UserSummary;
  event: Pick<Event, 'id' | 'title' | 'slug' | 'status'> | null;
  participation: Pick<Participation, 'id' | 'status' | 'participationType'> | null;
  images: Array<
    ExperienceImage & {
      file: UploadedAssetMetadata;
    }
  >;
};

export function toUploadedAssetDto(asset: UploadedAssetMetadata): UploadedAssetDto {
  return {
    id: asset.id,
    purpose: asset.purpose,
    originalFilename: asset.originalFilename,
    mimeType: asset.mimeType,
    sizeBytes: asset.sizeBytes,
    url: `${env.API_PREFIX}/uploads/${asset.id}`,
    createdAt: asset.createdAt.toISOString(),
  };
}

export function toAchievementDto(
  achievement: AchievementWithRelations,
  options: { includeUser?: boolean } = {},
): AchievementDto {
  return {
    id: achievement.id,
    userId: achievement.userId,
    ...(options.includeUser && achievement.user
      ? {
          user: {
            id: achievement.user.id,
            name: achievement.user.name,
            department: achievement.user.profile?.department ?? null,
            yearOfStudy: achievement.user.profile?.yearOfStudy ?? null,
          },
        }
      : {}),
    eventId: achievement.eventId ?? null,
    event: achievement.event
      ? {
          id: achievement.event.id,
          title: achievement.event.title,
          slug: achievement.event.slug,
          status: achievement.event.status,
        }
      : null,
    title: achievement.title,
    description: achievement.description ?? null,
    category: achievement.category,
    eventName: achievement.eventName,
    organizer: achievement.organizer ?? null,
    achievementDate: achievement.achievementDate.toISOString(),
    level: achievement.level,
    visibility: achievement.visibility,
    proofFileId: achievement.proofFileId ?? null,
    proofFile: achievement.proofFile ? toUploadedAssetDto(achievement.proofFile) : null,
    proofReference: achievement.proofReference ?? null,
    createdAt: achievement.createdAt.toISOString(),
    updatedAt: achievement.updatedAt.toISOString(),
  };
}

export function toExperienceDto(
  experience: ExperienceWithRelations,
  options: { includeModerationNote?: boolean } = {},
): ExperienceDto {
  const sortedImages = [...experience.images].sort((a, b) => a.sortOrder - b.sortOrder);

  return {
    id: experience.id,
    userId: experience.userId,
    author: {
      id: experience.user.id,
      name: experience.user.name,
      department: experience.user.profile?.department ?? null,
      yearOfStudy: experience.user.profile?.yearOfStudy ?? null,
    },
    eventId: experience.eventId ?? null,
    eventTitle: experience.event?.title ?? experience.eventTitleSnapshot,
    event: experience.event
      ? {
          id: experience.event.id,
          title: experience.event.title,
          slug: experience.event.slug,
          status: experience.event.status,
        }
      : null,
    participationId: experience.participationId ?? null,
    participation: experience.participation
      ? {
          id: experience.participation.id,
          status: experience.participation.status,
          participationType: experience.participation.participationType,
        }
      : null,
    title: experience.title,
    description: experience.description,
    whatLearned: experience.whatLearned ?? null,
    challengesFaced: experience.challengesFaced ?? null,
    tipsForParticipants: experience.tipsForParticipants ?? null,
    status: experience.status,
    moderationStatus: experience.moderationStatus,
    moderationNote: options.includeModerationNote ? (experience.moderationNote ?? null) : null,
    reviewedById: options.includeModerationNote ? (experience.reviewedById ?? null) : null,
    reviewedAt: experience.reviewedAt ? experience.reviewedAt.toISOString() : null,
    publishedAt: experience.publishedAt ? experience.publishedAt.toISOString() : null,
    images: sortedImages.map((img) => toUploadedAssetDto(img.file)),
    createdAt: experience.createdAt.toISOString(),
    updatedAt: experience.updatedAt.toISOString(),
  };
}
