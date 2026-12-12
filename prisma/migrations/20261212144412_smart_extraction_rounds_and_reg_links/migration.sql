-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "collegeProofSubmissionUrl" TEXT,
ADD COLUMN     "officialRegistrationUrl" TEXT,
ADD COLUMN     "resultAnnouncementDate" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "EventExtraction" ADD COLUMN     "evidence" JSONB;

-- CreateTable
CREATE TABLE "EventRound" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "roundOrder" INTEGER NOT NULL DEFAULT 1,
    "name" TEXT NOT NULL,
    "roundType" TEXT,
    "roundDate" TIMESTAMP(3),
    "roundEndDate" TIMESTAMP(3),
    "submissionDeadline" TIMESTAMP(3),
    "description" TEXT,
    "sourceExcerpt" TEXT,
    "originalDateText" TEXT,
    "isFinale" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EventRound_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EventRound_eventId_roundOrder_idx" ON "EventRound"("eventId", "roundOrder");

-- AddForeignKey
ALTER TABLE "EventRound" ADD CONSTRAINT "EventRound_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
