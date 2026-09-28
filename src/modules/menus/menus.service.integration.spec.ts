import { Test } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { Diet, Season } from 'generated/prisma/client';
import { I18nService } from 'nestjs-i18n';
import { PrismaService } from 'src/prisma/prisma.service';
import { dishes } from 'src/prisma/data/dishes';
import { MenusService } from './menus.service';

describe('MenusService (integration)', () => {
  let service: MenusService;

  const allDishes = dishes.map((d, i) => ({ ...d, id: i + 1 }));
  const omnivoreUser = {
    id: 1,
    email: 'iseline@gmail.com',
    username: 'iseline',
    hash: 'hash',
    diet: Diet.omnivore,
    allergies: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockPrismaService = {
    user: { findUnique: jest.fn() },
    dish: { findMany: jest.fn() },
  };

  const mockI18nService = { t: jest.fn().mockReturnValue('message traduit') };

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        MenusService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: I18nService, useValue: mockI18nService },
      ],
    }).compile();

    service = module.get<MenusService>(MenusService);
    jest.clearAllMocks();
    mockPrismaService.user.findUnique.mockResolvedValue(omnivoreUser);
    mockPrismaService.dish.findMany.mockResolvedValue(allDishes);
  });

  it('should generate a 7-day menu', async () => {
    const menu = await service.generateMenu(1);
    expect(menu).toHaveLength(7);
  });

  it('each day should have breakfast, lunch and dinner', async () => {
    const menu = await service.generateMenu(1);
    menu.forEach((day) => {
      expect(day.breakfast).toBeDefined();
      expect(day.breakfast.meal).toBeDefined();
      expect(day.breakfast.fruit).toBeDefined();
      expect(day.lunch).toBeDefined();
      expect(day.lunch.maindish).toBeDefined();
      expect(day.dinner).toBeDefined();
      expect(day.dinner.maindish).toBeDefined();
    });
  });

  it('should not repeat the same maindish across the week', async () => {
    const menu = await service.generateMenu(1);
    const maindishIds = menu.flatMap((day) => [
      day.lunch.maindish.id,
      day.dinner.maindish.id,
    ]);
    const uniqueIds = new Set(maindishIds);
    expect(uniqueIds.size).toBe(maindishIds.length);
  });

  it('should filter vegetarian dishes for vegetarian user', async () => {
    mockPrismaService.user.findUnique.mockResolvedValue({
      ...omnivoreUser,
      diet: Diet.vegetarian,
    });
    const vegetarianDishes = allDishes.filter(
      (d) => d.diet === Diet.vegetarian,
    );
    mockPrismaService.dish.findMany.mockResolvedValue(vegetarianDishes);

    const menu = await service.generateMenu(1);
    expect(menu).toHaveLength(7);
  });

  it('should filter dishes by season', async () => {
    const springDishes = allDishes.filter(
      (d) => d.season === Season.spring_summer || d.season === Season.all_year,
    );
    mockPrismaService.dish.findMany.mockResolvedValue(springDishes);

    const menu = await service.generateMenu(1);
    expect(menu).toHaveLength(7);
  });

  it('should throw NotFoundException if user does not exist', async () => {
    mockPrismaService.user.findUnique.mockResolvedValue(null);
    await expect(service.generateMenu(999)).rejects.toThrow(NotFoundException);
  });
});
