-- CreateEnum
CREATE TYPE "DocType" AS ENUM ('GST', 'CIN_LICENCE', 'PAN', 'UDYAM', 'FACTORY_LICENCE', 'ISO_9001', 'IATF_16949', 'ISO_14001', 'ISO_27001_TISAX', 'BCP', 'SUBSTANCES_DECLARATION', 'ANTI_BRIBERY');

-- CreateTable
CREATE TABLE "Document" (
    "id" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "type" "DocType" NOT NULL,
    "submitted" BOOLEAN NOT NULL DEFAULT false,
    "number" TEXT,
    "issueDate" TIMESTAMP(3),
    "expiryDate" TIMESTAMP(3),
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "fileUrl" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RiskResult" (
    "id" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "level" "RiskLevel" NOT NULL,
    "score" INTEGER,
    "knockOuts" JSONB NOT NULL,
    "factors" JSONB NOT NULL,
    "missingDocs" JSONB NOT NULL,
    "expiringDocs" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RiskResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RiskConfig" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "weights" JSONB NOT NULL,
    "thresholds" JSONB NOT NULL,
    "mandatoryDocs" JSONB NOT NULL,
    "expiryWarnDays" INTEGER NOT NULL DEFAULT 60,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RiskConfig_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Document_supplierId_type_key" ON "Document"("supplierId", "type");

-- CreateIndex
CREATE INDEX "RiskResult_supplierId_createdAt_idx" ON "RiskResult"("supplierId", "createdAt");

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RiskResult" ADD CONSTRAINT "RiskResult_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE CASCADE ON UPDATE CASCADE;
