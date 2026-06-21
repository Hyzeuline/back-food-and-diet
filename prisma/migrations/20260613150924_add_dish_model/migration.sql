-- CreateEnum
CREATE TYPE "MealType" AS ENUM ('breakfast', 'main_meal');

-- CreateEnum
CREATE TYPE "Category" AS ENUM ('starter', 'maindish', 'garniture', 'dessert', 'breakfast_carb', 'breakfast_protein', 'breakfast_fruit');

-- CreateEnum
CREATE TYPE "Season" AS ENUM ('spring_summer', 'autumn_winter', 'all_year');

-- CreateEnum
CREATE TYPE "Diet" AS ENUM ('vegetarian', 'omnivore');

-- CreateEnum
CREATE TYPE "FoodCategory" AS ENUM ('vegetable', 'protein', 'fruit', 'pastry', 'dairy_product', 'carb');

-- CreateEnum
CREATE TYPE "ProteinType" AS ENUM ('meat', 'fish', 'egg', 'legume');

-- CreateEnum
CREATE TYPE "Allergies" AS ENUM ('gluten', 'nuts', 'crustacean', 'lupine', 'egg', 'soya', 'milk', 'mustard', 'fish', 'celery', 'sulphites', 'sesame', 'mollusc', 'peanut');

-- CreateTable
CREATE TABLE "Dish" (
    "id" SERIAL NOT NULL,
    "titleFr" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "mealType" "MealType" NOT NULL,
    "category" "Category" NOT NULL,
    "foodCategory" "FoodCategory"[],
    "proteinType" "ProteinType",
    "diet" "Diet" NOT NULL,
    "season" "Season" NOT NULL,
    "allergies" "Allergies"[],
    "imageUrl" TEXT,
    "recipeId" INTEGER,

    CONSTRAINT "Dish_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Dish_titleFr_key" ON "Dish"("titleFr");

-- CreateIndex
CREATE UNIQUE INDEX "Dish_titleEn_key" ON "Dish"("titleEn");
