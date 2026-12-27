import { Test } from '@nestjs/testing';
import {
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
  BadGatewayException,
} from '@nestjs/common';
import { I18nService } from 'nestjs-i18n';
import { MealType } from 'generated/prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { MealAnalysisService } from './iaAnalyse.service';

const mockFetch = jest.fn();
global.fetch = mockFetch;

describe('MealAnalysisService', () => {
  let service: MealAnalysisService;

  const mockPrismaService = {
    diaryFood: { findUnique: jest.fn() },
    iaAnalyse: { findUnique: jest.fn(), create: jest.fn() },
    mealAnalysisMetric: { create: jest.fn() },
  };

  const mockI18nService = {
    t: jest.fn().mockReturnValue('message traduit'),
  };

  const mockMeal = {
    id: 1,
    userId: 1,
    date: new Date('2026-06-25'),
    mealType: MealType.main_meal,
    description: 'Poulet riz légumes',
    photos: [],
    fromMenu: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        MealAnalysisService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: I18nService, useValue: mockI18nService },
      ],
    }).compile();

    service = module.get<MealAnalysisService>(MealAnalysisService);
    jest.clearAllMocks();
    mockPrismaService.mealAnalysisMetric.create.mockResolvedValue({});
  });

  describe('analyzeMeal', () => {
    it('should throw NotFoundException if meal does not exist', async () => {
      mockPrismaService.diaryFood.findUnique.mockResolvedValue(null);

      await expect(service.analyzeMeal(999, 1)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw NotFoundException if meal belongs to another user', async () => {
      mockPrismaService.diaryFood.findUnique.mockResolvedValue({
        ...mockMeal,
        userId: 2,
      });

      await expect(service.analyzeMeal(1, 1)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ForbiddenException if meal is from menu', async () => {
      mockPrismaService.diaryFood.findUnique.mockResolvedValue({
        ...mockMeal,
        fromMenu: true,
      });

      await expect(service.analyzeMeal(1, 1)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should return existing analysis without calling IA (idempotence)', async () => {
      mockPrismaService.diaryFood.findUnique.mockResolvedValue(mockMeal);
      mockPrismaService.iaAnalyse.findUnique.mockResolvedValue({
        score: 5,
        advices: ['Ajouter un fruit'],
        error_message: null,
      });

      const result = await service.analyzeMeal(1, 1);

      expect(result).toEqual({
        score: 5,
        advices: ['Ajouter un fruit'],
        maxScore: 7,
      });
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should throw UnprocessableEntityException if existing analysis has error_message', async () => {
      mockPrismaService.diaryFood.findUnique.mockResolvedValue(mockMeal);
      mockPrismaService.iaAnalyse.findUnique.mockResolvedValue({
        score: null,
        advices: [],
        error_message: 'Je ne peux pas identifier les aliments',
      });

      await expect(service.analyzeMeal(1, 1)).rejects.toThrow(
        UnprocessableEntityException,
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should throw BadGatewayException if OpenRouter returns an error', async () => {
      mockPrismaService.diaryFood.findUnique.mockResolvedValue(mockMeal);
      mockPrismaService.iaAnalyse.findUnique.mockResolvedValue(null);

      mockFetch.mockResolvedValue({
        ok: false,
        status: 500,
        json: jest
          .fn()
          .mockResolvedValue({ error: { message: 'Server error' } }),
      });

      await expect(service.analyzeMeal(1, 1)).rejects.toThrow(
        BadGatewayException,
      );
    });

    it('should throw BadGatewayException if OpenRouter returns no tool_call', async () => {
      mockPrismaService.diaryFood.findUnique.mockResolvedValue(mockMeal);
      mockPrismaService.iaAnalyse.findUnique.mockResolvedValue(null);

      mockFetch.mockResolvedValue({
        ok: true,
        json: jest.fn().mockResolvedValue({
          choices: [{ message: { tool_calls: [] } }],
        }),
      });

      await expect(service.analyzeMeal(1, 1)).rejects.toThrow(
        BadGatewayException,
      );
    });

    it('should persist error and throw UnprocessableEntityException if IA cannot identify foods', async () => {
      mockPrismaService.diaryFood.findUnique.mockResolvedValue(mockMeal);
      mockPrismaService.iaAnalyse.findUnique.mockResolvedValue(null);
      mockPrismaService.iaAnalyse.create.mockResolvedValue({});

      mockFetch.mockResolvedValue({
        ok: true,
        json: jest.fn().mockResolvedValue({
          choices: [
            {
              message: {
                tool_calls: [
                  {
                    function: {
                      arguments: JSON.stringify({
                        score: null,
                        advices: [],
                        error_message: 'Je ne peux pas identifier les aliments',
                      }),
                    },
                  },
                ],
              },
            },
          ],
        }),
      });

      await expect(service.analyzeMeal(1, 1)).rejects.toThrow(
        UnprocessableEntityException,
      );

      // L'erreur est persistée en base pour éviter de rappeler l'IA
      expect(mockPrismaService.iaAnalyse.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ error_message: expect.any(String) }),
        }),
      );
    });

    it('should call IA, persist and return score and advices on success', async () => {
      mockPrismaService.diaryFood.findUnique.mockResolvedValue(mockMeal);
      mockPrismaService.iaAnalyse.findUnique.mockResolvedValue(null);
      mockPrismaService.iaAnalyse.create.mockResolvedValue({});

      mockFetch.mockResolvedValue({
        ok: true,
        json: jest.fn().mockResolvedValue({
          choices: [
            {
              message: {
                tool_calls: [
                  {
                    function: {
                      arguments: JSON.stringify({
                        score: 5,
                        advices: ['Ajouter un fruit'],
                      }),
                    },
                  },
                ],
              },
            },
          ],
        }),
      });

      const result = await service.analyzeMeal(1, 1);

      expect(result).toEqual({
        score: 5,
        advices: ['Ajouter un fruit'],
        maxScore: 7,
      });
      expect(mockPrismaService.iaAnalyse.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            score: 5,
            advices: ['Ajouter un fruit'],
          }),
        }),
      );
    });

    it('should return maxScore 6 for a breakfast meal', async () => {
      mockPrismaService.diaryFood.findUnique.mockResolvedValue({
        ...mockMeal,
        mealType: MealType.breakfast,
      });
      mockPrismaService.iaAnalyse.findUnique.mockResolvedValue({
        score: 6,
        advices: ['Félicitations votre repas est équilibré !'],
        error_message: null,
      });

      const result = await service.analyzeMeal(1, 1);

      expect(result).toEqual({
        score: 6,
        advices: ['Félicitations votre repas est équilibré !'],
        maxScore: 6,
      });
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('getAnalysis', () => {
    it('should throw NotFoundException if analysis does not exist', async () => {
      mockPrismaService.iaAnalyse.findUnique.mockResolvedValue(null);

      await expect(service.getAnalysis(999, 1)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw NotFoundException if analysis belongs to another user', async () => {
      mockPrismaService.iaAnalyse.findUnique.mockResolvedValue({
        score: 5,
        advices: [],
        error_message: null,
        diaryFood: { userId: 2 },
      });

      await expect(service.getAnalysis(1, 1)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw UnprocessableEntityException if analysis has error_message', async () => {
      mockPrismaService.iaAnalyse.findUnique.mockResolvedValue({
        score: null,
        advices: [],
        error_message: 'Aliments non identifiés',
        diaryFood: { userId: 1 },
      });

      await expect(service.getAnalysis(1, 1)).rejects.toThrow(
        UnprocessableEntityException,
      );
    });

    it('should return score and advices if analysis exists', async () => {
      mockPrismaService.iaAnalyse.findUnique.mockResolvedValue({
        score: 4,
        advices: ['Réduire les produits sucrés'],
        error_message: null,
        diaryFood: { userId: 1, mealType: MealType.main_meal },
      });

      const result = await service.getAnalysis(1, 1);

      expect(result).toEqual({
        score: 4,
        advices: ['Réduire les produits sucrés'],
        maxScore: 7,
      });
    });
  });
});
