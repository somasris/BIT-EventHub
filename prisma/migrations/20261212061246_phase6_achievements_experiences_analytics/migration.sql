-- CreateEnum
CREATE TYPE "AchievementCategory" AS ENUM ('HACKATHON', 'SYMPOSIUM', 'CODING_COMPETITION', 'WORKSHOP', 'CERTIFICATION', 'PAPER_PRESENTATION', 'PROJECT_COMPETITION', 'OTHER');

-- CreateEnum
CREATE TYPE "AchievementLevel" AS ENUM ('PARTICIPATION', 'FINALIST', 'WINNER', 'RUNNER_UP', 'HONORABLE_MENTION', 'CERTIFIED', 'OTHER');

-- CreateEnum
CREATE TYPE "ContentVisibility" AS ENUM ('PRIVATE', 'MEMBER', 'PUBLIC');

-- CreateEnum
CREATE TYPE "ExperienceStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "ExperienceModerationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'REMOVED');

-- CreateEnum
CREATE TYPE "UploadedAssetPurpose" AS ENUM ('ACHIEVEMENT_PROOF', 'EXPERIENCE_IMAGE');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'EXPERIENCE_APPROVED';
ALTER TYPE "NotificationType" ADD VALUE 'EXPERIENCE_REJECTED';
ALTER TYPE "NotificationType" ADD VALUE 'EXPERIENCE_REMOVED';

-- CreateTable
CREATE TABLE "UploadedAsset" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "purpose" "UploadedAssetPurpose" NOT NULL,
    "originalFilename" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UploadedAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Achievement" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "eventId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "category" "AchievementCategory" NOT NULL,
    "eventName" TEXT NOT NULL,
    "organizer" TEXT,
    "achievementDate" TIMESTAMP(3) NOT NULL,
    "level" "AchievementLevel" NOT NULL,
    "visibility" "ContentVisibility" NOT NULL DEFAULT 'MEMBER',
    "proofFileId" TEXT,
    "proofReference" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Achievement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Experience" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "eventId" TEXT,
    "participationId" TEXT,
    "eventTitleSnapshot" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "whatLearned" TEXT,
    "challengesFaced" TEXT,
    "tipsForParticipants" TEXT,
    "status" "ExperienceStatus" NOT NULL DEFAULT 'DRAFT',
    "moderationStatus" "ExperienceModerationStatus" NOT NULL DEFAULT 'PENDING',
    "moderationNote" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Experience_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExperienceImage" (
    "id" TEXT NOT NULL,
    "experienceId" TEXT NOT NULL,
    "fileId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExperienceImage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UploadedAsset_ownerId_createdAt_idx" ON "UploadedAsset"("ownerId", "createdAt");

-- CreateIndex
CREATE INDEX "UploadedAsset_purpose_idx" ON "UploadedAsset"("purpose");

-- CreateIndex
CREATE UNIQUE INDEX "Achievement_proofFileId_key" ON "Achievement"("proofFileId");

-- CreateIndex
CREATE INDEX "Achievement_userId_achievementDate_idx" ON "Achievement"("userId", "achievementDate");

-- CreateIndex
CREATE INDEX "Achievement_category_level_idx" ON "Achievement"("category", "level");

-- CreateIndex
CREATE INDEX "Achievement_visibility_achievementDate_idx" ON "Achievement"("visibility", "achievementDate");

-- CreateIndex
CREATE INDEX "Achievement_eventId_idx" ON "Achievement"("eventId");

-- CreateIndex
CREATE INDEX "Achievement_createdAt_idx" ON "Achievement"("createdAt");

-- CreateIndex
CREATE INDEX "Experience_userId_status_createdAt_idx" ON "Experience"("userId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "Experience_eventId_status_moderationStatus_idx" ON "Experience"("eventId", "status", "moderationStatus");

-- CreateIndex
CREATE INDEX "Experience_status_moderationStatus_publishedAt_idx" ON "Experience"("status", "moderationStatus", "publishedAt");

-- CreateIndex
CREATE INDEX "Experience_moderationStatus_createdAt_idx" ON "Experience"("moderationStatus", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ExperienceImage_fileId_key" ON "ExperienceImage"("fileId");

-- CreateIndex
CREATE INDEX "ExperienceImage_experienceId_sortOrder_idx" ON "ExperienceImage"("experienceId", "sortOrder");

-- AddForeignKey
ALTER TABLE "UploadedAsset" ADD CONSTRAINT "UploadedAsset_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Achievement" ADD CONSTRAINT "Achievement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Achievement" ADD CONSTRAINT "Achievement_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Achievement" ADD CONSTRAINT "Achievement_proofFileId_fkey" FOREIGN KEY ("proofFileId") REFERENCES "UploadedAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Experience" ADD CONSTRAINT "Experience_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Experience" ADD CONSTRAINT "Experience_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Experience" ADD CONSTRAINT "Experience_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Experience" ADD CONSTRAINT "Experience_participationId_fkey" FOREIGN KEY ("participationId") REFERENCES "Participation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExperienceImage" ADD CONSTRAINT "ExperienceImage_experienceId_fkey" FOREIGN KEY ("experienceId") REFERENCES "Experience"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExperienceImage" ADD CONSTRAINT "ExperienceImage_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "UploadedAsset"("id") ON DELETE CASCADE ON UPDATE CASCADE;
