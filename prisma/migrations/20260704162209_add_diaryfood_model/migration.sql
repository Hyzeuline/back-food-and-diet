-- AlterTable
ALTER TABLE "User" ALTER COLUMN "allergies" DROP DEFAULT,
ALTER COLUMN "diet" DROP DEFAULT;

-- CreateTable
CREATE TABLE "DiaryFood" (
    "id" SERIAL NOT NULL,
    "date" DATE NOT NULL,
    "mealType" "MealType" NOT NULL,
    "description" TEXT,
    "photo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" INTEGER NOT NULL,

    CONSTRAINT "DiaryFood_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "DiaryFood" ADD CONSTRAINT "DiaryFood_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
