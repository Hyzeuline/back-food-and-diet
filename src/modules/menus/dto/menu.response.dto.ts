export class DishResponseDto {
  id: number;
  titleFr: string;
  titleEn: string;
  imageUrl: string | null;
  recipeId: number | null;
}

class MealSlotResponseDto {
  maindish: DishResponseDto;
  garniture: DishResponseDto | null;
  starter: DishResponseDto | null;
  dessert: DishResponseDto | null;
}

class BreakfastResponseDto {
  meal: DishResponseDto;
  fruit: DishResponseDto;
}

export class DayResponseDto {
  day: number;
  breakfast: BreakfastResponseDto;
  lunch: MealSlotResponseDto;
  dinner: MealSlotResponseDto;
}
