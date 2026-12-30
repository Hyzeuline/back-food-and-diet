import { Dish, FoodCategory } from 'generated/prisma/client';
import { buildMeal } from './menus.builder';
import { clearKeywordsCache } from './utils/menus.utils';

const makeDish = (titleFr: string, foodCategory: FoodCategory[]) =>
  ({ titleFr, foodCategory }) as Dish;

// Le tirage est aléatoire : on répète la composition pour vérifier que la règle
// est toujours respectée, et pas seulement sur un tirage favorable.
const DRAWS = 50;

const buildManyMeals = (pools: {
  maindishes: Dish[];
  garnitures?: Dish[];
  starters?: Dish[];
}) =>
  Array.from({ length: DRAWS }, () =>
    buildMeal(
      new Set<string>(),
      pools.maindishes,
      pools.garnitures ?? [],
      pools.starters ?? [],
      [],
    ),
  );

describe('buildMeal', () => {
  beforeEach(() => clearKeywordsCache());

  it('should never serve a protein garniture with a protein maindish', () => {
    const meals = buildManyMeals({
      maindishes: [makeDish('Poulet rôti', [FoodCategory.protein])],
      garnitures: [
        makeDish('Oeufs brouillés', [FoodCategory.protein]),
        makeDish('Haricots verts', [FoodCategory.vegetable]),
      ],
    });

    meals.forEach((meal) =>
      expect(meal?.garniture?.titleFr).toBe('Haricots verts'),
    );
  });

  it('should never serve a carb starter with a carb maindish', () => {
    const meals = buildManyMeals({
      maindishes: [makeDish('Pâtes au pesto', [FoodCategory.carb])],
      garnitures: [makeDish('Courgettes grillées', [FoodCategory.vegetable])],
      starters: [
        makeDish('Taboulé au thon', [FoodCategory.carb, FoodCategory.protein]),
        makeDish('Oeufs mimosa', [FoodCategory.protein]),
      ],
    });

    meals.forEach((meal) =>
      expect(meal?.starter?.titleFr).toBe('Oeufs mimosa'),
    );
  });

  it('should add a vegetable starter when the meal has no vegetable', () => {
    const meals = buildManyMeals({
      maindishes: [
        makeDish('Riz cantonais', [FoodCategory.protein, FoodCategory.carb]),
      ],
      starters: [
        makeDish('Fromage frais', [FoodCategory.dairy_product]),
        makeDish('Carottes râpées', [FoodCategory.vegetable]),
      ],
    });

    meals.forEach((meal) =>
      expect(meal?.starter?.titleFr).toBe('Carottes râpées'),
    );
  });

  it('should return null when no garniture is compatible', () => {
    const [meal] = buildManyMeals({
      maindishes: [makeDish('Poulet rôti', [FoodCategory.protein])],
      garnitures: [makeDish('Oeufs brouillés', [FoodCategory.protein])],
      starters: [makeDish('Carottes râpées', [FoodCategory.vegetable])],
    });

    expect(meal).toBeNull();
  });
});
