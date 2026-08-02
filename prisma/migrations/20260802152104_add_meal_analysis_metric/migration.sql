-- CreateTable
CREATE TABLE "MealAnalysisMetric" (
    "id" SERIAL NOT NULL,
    "diaryFoodId" INTEGER,
    "durationMs" INTEGER NOT NULL,
    "success" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MealAnalysisMetric_pkey" PRIMARY KEY ("id")
);
