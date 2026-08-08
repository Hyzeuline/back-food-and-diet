import { Dish, FoodCategory } from 'generated/prisma/client';
import { noSharedKeyword, pickRandom, shuffle } from './utils/menus.utils';
import { DayMenu, MealSlot, Pools } from './types/menus.types';

export const buildMeal = (
  usedTitles: Set<string>,
  maindishPool: Dish[],
  garniturePool: Dish[],
  starterPool: Dish[],
  dessertPool: Dish[],
): MealSlot | null => {
  const exclusiveGroups: readonly FoodCategory[][] = [
    [FoodCategory.protein],
    [FoodCategory.dairy_product],
    [FoodCategory.carb, FoodCategory.pastry],
  ];

  const respectExclusiveCategories = (
    dish: Dish,
    mealCategories: Set<FoodCategory>,
  ): boolean =>
    exclusiveGroups.every(
      (group) =>
        !(
          group.some((category) => mealCategories.has(category)) &&
          group.some((category) => dish.foodCategory.includes(category))
        ),
    );

  const getAvailableDishes = (dishesPool: Dish[], dishesUsed: Set<string>) =>
    dishesPool.filter((dish) => !dishesUsed.has(dish.titleFr));

  const shuffledMaindishes = shuffle(
    getAvailableDishes(maindishPool, usedTitles),
  );

  for (const maindish of shuffledMaindishes) {
    const currentMealTitles = new Set(usedTitles);
    currentMealTitles.add(maindish.titleFr);
    const mealCategories = new Set<FoodCategory>(maindish.foodCategory);

    // Garniture
    let garniture: Dish | null = null;
    if (maindish.foodCategory.length === 1) {
      const garnitureCandidates = getAvailableDishes(
        garniturePool,
        currentMealTitles,
      ).filter(
        (dish) =>
          noSharedKeyword(dish, maindish) &&
          respectExclusiveCategories(dish, mealCategories),
      );
      if (garnitureCandidates.length === 0) continue;

      garniture = pickRandom(garnitureCandidates);
      if (garniture) {
        currentMealTitles.add(garniture.titleFr);
        garniture.foodCategory.forEach((fc) => mealCategories.add(fc));
      }
    }

    // Starter
    const mealNeedsGroup = (group: readonly FoodCategory[]) =>
      !group.some((cat) => mealCategories.has(cat));

    const needProtein = mealNeedsGroup([FoodCategory.protein]);
    const needCarb = mealNeedsGroup([FoodCategory.carb, FoodCategory.pastry]);
    const needVegetable = mealNeedsGroup([FoodCategory.vegetable]);
    const hasNeeds = needCarb || needVegetable || needProtein;

    let starter: Dish | null = null;

    if (hasNeeds) {
      const baseFilter = (dish: Dish) =>
        noSharedKeyword(dish, maindish) &&
        (!garniture || noSharedKeyword(dish, garniture)) &&
        respectExclusiveCategories(dish, mealCategories);

      const coversNeed = (dish: Dish) => ({
        coverCarb:
          !needCarb ||
          dish.foodCategory.includes(FoodCategory.carb) ||
          dish.foodCategory.includes(FoodCategory.pastry),
        coverVegetable:
          !needVegetable || dish.foodCategory.includes(FoodCategory.vegetable),
        coverProtein:
          !needProtein || dish.foodCategory.includes(FoodCategory.protein),
      });

      const idealStarterCandidates = getAvailableDishes(
        starterPool,
        currentMealTitles,
      ).filter((dish) => {
        const { coverCarb, coverVegetable, coverProtein } = coversNeed(dish);
        return baseFilter(dish) && coverCarb && coverVegetable && coverProtein;
      });

      if (idealStarterCandidates.length > 0) {
        starter = pickRandom(idealStarterCandidates);
      } else if (needVegetable || needProtein) {
        const needCandidates = getAvailableDishes(
          starterPool,
          currentMealTitles,
        ).filter((dish) => {
          const { coverVegetable, coverProtein } = coversNeed(dish);
          return baseFilter(dish) && (coverVegetable || coverProtein);
        });
        if (needCandidates.length === 0) continue;
        starter = pickRandom(needCandidates);
      } else if (needCarb) {
        const carbCandidates = getAvailableDishes(
          starterPool,
          currentMealTitles,
        ).filter((dish) => {
          const { coverCarb } = coversNeed(dish);
          return baseFilter(dish) && coverCarb;
        });
        if (carbCandidates.length > 0) {
          starter = pickRandom(carbCandidates);
        }
      }

      if (starter) {
        currentMealTitles.add(starter.titleFr);
        starter.foodCategory.forEach((fc) => mealCategories.add(fc));
      }
    }
    const allDesserts = getAvailableDishes(dessertPool, currentMealTitles);

    const exclusiveDesserts = allDesserts.filter((dish) =>
      respectExclusiveCategories(dish, mealCategories),
    );
    const fruitDesserts = allDesserts.filter((dish) =>
      dish.foodCategory.includes(FoodCategory.fruit),
    );

    const mealMissingCarb =
      !mealCategories.has(FoodCategory.carb) &&
      !mealCategories.has(FoodCategory.pastry);
    const carbDesserts = exclusiveDesserts.filter(
      (dish) =>
        dish.foodCategory.includes(FoodCategory.carb) ||
        dish.foodCategory.includes(FoodCategory.pastry),
    );

    const dessertCandidates =
      mealMissingCarb && carbDesserts.length
        ? carbDesserts
        : exclusiveDesserts.length
          ? exclusiveDesserts
          : fruitDesserts.length
            ? fruitDesserts
            : allDesserts;

    const dessert = pickRandom(dessertCandidates);
    if (dessert) currentMealTitles.add(dessert.titleFr);

    for (const title of currentMealTitles) usedTitles.add(title);
    return { maindish, garniture, starter, dessert };
  }

  return null;
};

export const tryBuildMenu = (pools: Pools) => {
  const {
    breakfastPool,
    maindishPool,
    garniturePool,
    starterPool,
    dessertPool,
    fruitPool,
  } = pools;

  const usedTitles = new Set<string>();
  const available = (dishes: Dish[]) =>
    dishes.filter((dish) => !usedTitles.has(dish.titleFr));

  const menu: DayMenu[] = [];

  for (let day = 0; day < 7; day++) {
    // Breakfast
    const meal = pickRandom(available(breakfastPool));
    if (!meal) return null;
    usedTitles.add(meal.titleFr);

    const fruit = pickRandom(fruitPool);
    if (!fruit) return null;
    usedTitles.add(fruit.titleFr);

    const lunch = buildMeal(
      usedTitles,
      maindishPool,
      garniturePool,
      starterPool,
      dessertPool,
    );
    if (!lunch) return null;

    const dinner = buildMeal(
      usedTitles,
      maindishPool,
      garniturePool,
      starterPool,
      dessertPool,
    );
    if (!dinner) return null;

    usedTitles.delete(fruit.titleFr);

    menu.push({ day, breakfast: { meal, fruit }, lunch, dinner });
  }

  return menu;
};
