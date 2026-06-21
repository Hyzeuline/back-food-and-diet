import { Test } from '@nestjs/testing';
import {
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { Allergies, Diet, Season } from 'generated/prisma/client';
import { I18nService } from 'nestjs-i18n';
import { PrismaService } from 'src/prisma/prisma.service';
import * as MenuBuilder from './menus.builder';
import * as MenuUtils from './utils/menus.utils';
import { MenusService } from './menus.service';

jest.mock('./menus.builder');
jest.mock('./utils/menus.utils');

const mockMenu = Array.from({ length: 7 }, (_, i) => ({
  day: i,
  breakfast: { meal: null, fruit: null },
  lunch: null,
  dinner: null,
}));

const mockUser = {
  id: 1,
  email: 'iseline@gmail.com',
  username: 'iseline',
  hash: 'hash',
  diet: Diet.omnivore,
  allergies: [],
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('MenusService', () => {
  let service: MenusService;

  const mockPrismaService = {
    user: { findUnique: jest.fn() },
    dish: { findMany: jest.fn().mockResolvedValue([]) },
  };

  const mockI18nService = {
    t: jest.fn().mockReturnValue('message traduit'),
  };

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
    mockPrismaService.dish.findMany.mockResolvedValue([]);
    (MenuUtils.getCurrentSeason as jest.Mock).mockReturnValue(
      Season.spring_summer,
    );
    (MenuUtils.toMenuDto as jest.Mock).mockReturnValue(mockMenu);
    (MenuBuilder.tryBuildMenu as jest.Mock).mockReturnValue(mockMenu);
  });

  describe('generateMenu', () => {
    it('throws if user does not exist', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.generateMenu(999)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockPrismaService.dish.findMany).not.toHaveBeenCalled();
    });

    it('filters dishes by current season', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);

      await service.generateMenu(1);

      expect(mockPrismaService.dish.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            season: { in: [Season.spring_summer, Season.all_year] },
          }),
        }),
      );
    });

    it('does not apply diet filter for omnivore user', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        ...mockUser,
        diet: Diet.omnivore,
      });

      await service.generateMenu(1);

      const callArg = mockPrismaService.dish.findMany.mock.calls[0][0];
      expect(callArg.where).not.toHaveProperty('diet');
    });

    it('filters vegetarian dishes for vegetarian user', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        ...mockUser,
        diet: Diet.vegetarian,
      });

      await service.generateMenu(1);

      expect(mockPrismaService.dish.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ diet: Diet.vegetarian }),
        }),
      );
    });

    it('does not apply allergy filter when user has no allergies', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        ...mockUser,
        allergies: [],
      });

      await service.generateMenu(1);

      const callArg = mockPrismaService.dish.findMany.mock.calls[0][0];
      expect(callArg.where).not.toHaveProperty('NOT');
    });

    it('excludes dishes containing user allergens', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        ...mockUser,
        allergies: [Allergies.gluten, Allergies.milk],
      });

      await service.generateMenu(1);

      expect(mockPrismaService.dish.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            NOT: { allergies: { hasSome: [Allergies.gluten, Allergies.milk] } },
          }),
        }),
      );
    });

    it('returns the menu on first successful attempt', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);

      const result = await service.generateMenu(1);

      expect(result).toEqual(mockMenu);
      expect(MenuBuilder.tryBuildMenu).toHaveBeenCalledTimes(1);
    });

    it('retries if first attempt fails', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      (MenuBuilder.tryBuildMenu as jest.Mock)
        .mockReturnValueOnce(null)
        .mockReturnValueOnce(mockMenu);

      const result = await service.generateMenu(1);

      expect(result).toEqual(mockMenu);
      expect(MenuBuilder.tryBuildMenu).toHaveBeenCalledTimes(2);
    });

    it('throws after 3 failed attempts', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      (MenuBuilder.tryBuildMenu as jest.Mock).mockReturnValue(null);

      await expect(service.generateMenu(1)).rejects.toThrow(
        InternalServerErrorException,
      );
      expect(MenuBuilder.tryBuildMenu).toHaveBeenCalledTimes(3);
    });
  });
});
