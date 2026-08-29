-- Delete existing rows to allow schema change (dev data only)
DELETE FROM "IaAnalyse";

-- Drop old column
ALTER TABLE "IaAnalyse" DROP COLUMN "description";

-- Add new columns
ALTER TABLE "IaAnalyse" ADD COLUMN "score" INTEGER NOT NULL;
ALTER TABLE "IaAnalyse" ADD COLUMN "advices" TEXT[] NOT NULL;
