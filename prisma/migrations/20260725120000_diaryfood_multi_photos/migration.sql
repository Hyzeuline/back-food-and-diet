-- Replace single "photo" column with a "photos" array, preserving existing values
ALTER TABLE "DiaryFood" ADD COLUMN "photos" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

UPDATE "DiaryFood" SET "photos" = ARRAY["photo"] WHERE "photo" IS NOT NULL;

ALTER TABLE "DiaryFood" DROP COLUMN "photo";
