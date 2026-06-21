import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { Category, Diet, FoodCategory, Season } from 'generated/prisma/client';
import { I18nService } from 'nestjs-i18n';
import { PrismaService } from 'src/prisma/prisma.service';
import { tryBuildMenu } from './menus.builder';
import { DayResponseDto } from './dto/menu.response.dto';
import {
  clearKeywordsCache,
  getCurrentSeason,
  toMenuDto,
} from './utils/menus.utils';
import { Pools } from './types/menus.types';

class MenuGenerationError extends InternalServerErrorException {
  constructor(
    message: string,
    public readonly userId: number,
  ) {
    super(message);
  }
}

const maxRetries = 3;

@Injectable()
export class MenusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly i18n: I18nService,
  ) {}

  async generateMenu(userId: number): Promise<DayResponseDto[]> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user)
      throw new NotFoundException(this.i18n.t('events.user.userNotFound'));

    const currentSeason = getCurrentSeason();
    const pool = await this.prisma.dish.findMany({
      where: {
        ...(user.diet === Diet.vegetarian && { diet: Diet.vegetarian }),
        season: { in: [currentSeason, Season.all_year] },
        ...(user.allergies.length > 0 && {
          NOT: { allergies: { hasSome: user.allergies } },
        }),
      },
    });

    const pools: Pools = {
      breakfastPool: [],
      maindishPool: [],
      garniturePool: [],
      starterPool: [],
      dessertPool: [],
      fruitPool: [],
    };

    pool.forEach((dish) => {
      switch (dish.category) {
        case Category.breakfast:
          pools.breakfastPool.push(dish);
          break;
        case Category.maindish:
          pools.maindishPool.push(dish);
          break;
        case Category.garniture:
          pools.garniturePool.push(dish);
          break;
        case Category.starter:
          pools.starterPool.push(dish);
          break;
        case Category.dessert:
          pools.dessertPool.push(dish);
          if (dish.foodCategory.includes(FoodCategory.fruit))
            pools.fruitPool.push(dish);
          break;
      }
    });

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      const menu = tryBuildMenu(pools);
      if (menu) {
        clearKeywordsCache();
        return toMenuDto(menu);
      }
    }

    clearKeywordsCache();
    throw new MenuGenerationError(
      this.i18n.t('events.menu.menuGenerationError'),
      userId,
    );
  }
}
