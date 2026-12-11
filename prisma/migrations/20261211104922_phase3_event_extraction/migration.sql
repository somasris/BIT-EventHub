-- CreateEnum
CREATE TYPE "ExtractionSourceType" AS ENUM ('EMAIL_TEXT', 'PDF_UPLOAD', 'IMAGE_POSTER', 'URL', 'CSV_IMPORT', 'XLSX_IMPORT');

-- CreateEnum
CREATE TYPE "ExtractionStatus" AS ENUM ('PENDING', 'PROCESSING', 'NEEDS_REVIEW', 'SAVED_AS_DRAFT', 'DISCARDED', 'FAILED');

-- CreateTable
CREATE TABLE "EventSource" (
    "id" TEXT NOT NULL,
    "sourceType" "ExtractionSourceType" NOT NULL,
    "sourceLabel" TEXT,
    "originalFilename" TEXT,
    "submittedUrl" TEXT,
    "mimeType" TEXT,
    "fileSizeBytes" INTEGER,
    "rawText" TEXT,
    "rawTextPreview" TEXT,
    "rowErrors" JSONB,
    "submittedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventExtraction" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "candidateIndex" INTEGER NOT NULL DEFAULT 0,
    "status" "ExtractionStatus" NOT NULL DEFAULT 'PENDING',
    "providerName" TEXT,
    "extractedData" JSONB,
    "identifiedFields" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "missingFields" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "uncertainFields" JSONB,
    "confidence" JSONB,
    "notes" TEXT,
    "errorMessage" TEXT,
    "draftEventId" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EventExtraction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EventSource_sourceType_createdAt_idx" ON "EventSource"("sourceType", "createdAt");

-- CreateIndex
CREATE INDEX "EventSource_submittedById_idx" ON "EventSource"("submittedById");

-- CreateIndex
CREATE INDEX "EventSource_createdAt_idx" ON "EventSource"("createdAt");

-- CreateIndex
CREATE INDEX "EventExtraction_status_createdAt_idx" ON "EventExtraction"("status", "createdAt");

-- CreateIndex
CREATE INDEX "EventExtraction_sourceId_idx" ON "EventExtraction"("sourceId");

-- CreateIndex
CREATE INDEX "EventExtraction_draftEventId_idx" ON "EventExtraction"("draftEventId");

-- AddForeignKey
ALTER TABLE "EventSource" ADD CONSTRAINT "EventSource_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventExtraction" ADD CONSTRAINT "EventExtraction_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "EventSource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventExtraction" ADD CONSTRAINT "EventExtraction_draftEventId_fkey" FOREIGN KEY ("draftEventId") REFERENCES "Event"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventExtraction" ADD CONSTRAINT "EventExtraction_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
