-- AlterTable
ALTER TABLE "User" ADD COLUMN "allergies" "Allergies"[] NOT NULL DEFAULT ARRAY[]::"Allergies"[];
ALTER TABLE "User" ADD COLUMN "diet" "Diet" NOT NULL DEFAULT 'omnivore';
