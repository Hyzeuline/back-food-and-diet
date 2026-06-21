import { Dish, FoodCategory, Season } from 'generated/prisma/client';
import { DayResponseDto, DishResponseDto } from '../dto/menu.response.dto';
import { DayMenu, MealSlot } from '../types/menus.types';

const emptyWords = new Set([
  'à',
  'de',
  'et',
  'la',
  'le',
  'les',
  'au',
  'aux',
  'des',
  'du',
  'un',
  'une',
]);

export function getCurrentSeason(): Season {
  const autumnWinterMonths = [9, 10, 11, 0, 1, 2];
  const currentMonth = new Date().getMonth();
  return autumnWinterMonths.includes(currentMonth)
    ? Season.autumn_winter
    : Season.spring_summer;
}

const keywordsCache = new Map<string, Set<string>>();

export function clearKeywordsCache(): void {
  keywordsCache.clear();
}

export function getKeywords(title: string): Set<string> {
  const cached = keywordsCache.get(title);
  if (cached) return cached;

  const keywords = new Set(
    title
      .toLowerCase()
      .split(/\s+/)
      .filter((word) => word.length > 0 && !emptyWords.has(word)),
  );
  keywordsCache.set(title, keywords);
  return keywords;
}

export function noSharedKeyword(a: Dish, b: Dish): boolean {
  const kwA = getKeywords(a.titleFr);
  const kwB = getKeywords(b.titleFr);
  for (const word of kwA) {
    if (kwB.has(word)) return false;
  }
  return true;
}

export const toDishDto = (dish: Dish): DishResponseDto => ({
  id: dish.id,
  titleFr: dish.titleFr,
  titleEn: dish.titleEn,
  imageUrl: dish.imageUrl,
  recipeId: dish.recipeId,
});

const toMealSlotDto = (slot: MealSlot) => ({
  maindish: toDishDto(slot.maindish),
  garniture: slot.garniture ? toDishDto(slot.garniture) : null,
  starter: slot.starter ? toDishDto(slot.starter) : null,
  dessert: slot.dessert ? toDishDto(slot.dessert) : null,
});

export const toMenuDto = (menu: DayMenu[]): DayResponseDto[] =>
  menu.map(({ day, breakfast, lunch, dinner }) => ({
    day,
    breakfast: {
      meal: toDishDto(breakfast.meal),
      fruit: toDishDto(breakfast.fruit),
    },
    lunch: toMealSlotDto(lunch),
    dinner: toMealSlotDto(dinner),
  }));

export function pickRandom<T>(arr: T[]): T | null {
  if (arr.length === 0) return null;
  return arr[Math.floor(Math.random() * arr.length)];
}

export function shuffle<T>(arr: T[]): T[] {
  const result = [...arr];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
