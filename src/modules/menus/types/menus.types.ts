import { Dish } from 'generated/prisma/client';

export type Pools = {
  breakfastPool: Dish[];
  maindishPool: Dish[];
  garniturePool: Dish[];
  starterPool: Dish[];
  dessertPool: Dish[];
  fruitPool: Dish[];
};

export type MealSlot = {
  maindish: Dish;
  garniture: Dish | null;
  starter: Dish | null;
  dessert: Dish | null;
};

export type Breakfast = {
  meal: Dish;
  fruit: Dish;
};

export type DayMenu = {
  day: number;
  breakfast: Breakfast;
  lunch: MealSlot;
  dinner: MealSlot;
};
