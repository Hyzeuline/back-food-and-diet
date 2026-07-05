-- CreateTable
CREATE TABLE "IaAnalyse" (
    "id" SERIAL NOT NULL,
    "date" DATE NOT NULL,
    "description" TEXT NOT NULL,
    "diaryFoodId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IaAnalyse_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "IaAnalyse_diaryFoodId_key" ON "IaAnalyse"("diaryFoodId");

-- AddForeignKey
ALTER TABLE "IaAnalyse" ADD CONSTRAINT "IaAnalyse_diaryFoodId_fkey" FOREIGN KEY ("diaryFoodId") REFERENCES "DiaryFood"("id") ON DELETE CASCADE ON UPDATE CASCADE;
