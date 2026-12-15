-- CreateEnum
CREATE TYPE "DecisionType" AS ENUM ('APPROVE', 'APPROVE_WITH_CONDITIONS', 'REJECT', 'REQUEST_DOCS');

-- AlterTable
ALTER TABLE "RiskResult" ADD COLUMN     "aiConditions" JSONB,
ADD COLUMN     "aiFlags" JSONB,
ADD COLUMN     "aiRecommendation" TEXT,
ADD COLUMN     "aiSource" TEXT,
ADD COLUMN     "aiSummary" TEXT,
ADD COLUMN     "assessmentId" TEXT,
ADD COLUMN     "categoryScores" JSONB,
ADD COLUMN     "confidence" INTEGER,
ADD COLUMN     "criticality" "Criticality",
ADD COLUMN     "nextReviewDate" TIMESTAMP(3),
ADD COLUMN     "recommendedAction" TEXT;

-- CreateTable
CREATE TABLE "Assessment" (
    "id" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "siteNotes" TEXT,
    "visitDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Assessment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Decision" (
    "id" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "deciderId" TEXT NOT NULL,
    "type" "DecisionType" NOT NULL,
    "comment" TEXT NOT NULL,
    "conditions" TEXT,
    "dueDate" TIMESTAMP(3),
    "requestedDocs" JSONB,
    "level" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Decision_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Assessment_supplierId_createdAt_idx" ON "Assessment"("supplierId", "createdAt");

-- CreateIndex
CREATE INDEX "Decision_supplierId_createdAt_idx" ON "Decision"("supplierId", "createdAt");

-- AddForeignKey
ALTER TABLE "Assessment" ADD CONSTRAINT "Assessment_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Decision" ADD CONSTRAINT "Decision_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE CASCADE ON UPDATE CASCADE;
