import { Test } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { MealType } from 'generated/prisma/client';
import { I18nService } from 'nestjs-i18n';
import { PrismaService } from 'src/prisma/prisma.service';
import { DiaryFoodService } from './diaryFood.service';
import { CloudinaryService } from './cloudinary.service';
import { MealAnalysisService } from '../mealAnalysis/iaAnalyse.service';

const mockFetch = jest.fn();
global.fetch = mockFetch;

describe('DiaryFood + MealAnalysis (integration)', () => {
  let diaryFoodService: DiaryFoodService;
  let mealAnalysisService: MealAnalysisService;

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

  const mockPrismaService = {
    diaryFood: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      findMany: jest.fn(),
    },
    iaAnalyse: { findUnique: jest.fn(), create: jest.fn() },
    mealAnalysisMetric: { create: jest.fn().mockResolvedValue({}) },
  };

  const mockI18nService = { t: jest.fn().mockReturnValue('message traduit') };
  const mockCloudinaryService = { upload: jest.fn() };

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        DiaryFoodService,
        MealAnalysisService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: I18nService, useValue: mockI18nService },
        { provide: CloudinaryService, useValue: mockCloudinaryService },
      ],
    }).compile();

    diaryFoodService = module.get<DiaryFoodService>(DiaryFoodService);
    mealAnalysisService = module.get<MealAnalysisService>(MealAnalysisService);
    jest.clearAllMocks();
    mockPrismaService.mealAnalysisMetric.create.mockResolvedValue({});
  });

  it('should allow update before analysis', async () => {
    const updatedMeal = { ...mockMeal, description: 'Salade' };
    mockPrismaService.diaryFood.findUnique.mockResolvedValue({
      ...mockMeal,
      iaAnalyse: null,
    });
    mockPrismaService.diaryFood.update.mockResolvedValue(updatedMeal);

    const result = await diaryFoodService.updateMeal(1, 1, {
      description: 'Salade',
    });
    expect(result.description).toBe('Salade');
  });

  it('should block update after meal has been analysed', async () => {
    mockPrismaService.diaryFood.findUnique.mockResolvedValue({
      ...mockMeal,
      iaAnalyse: { score: 5, advices: ['Ajouter un fruit'] },
    });

    await expect(
      diaryFoodService.updateMeal(1, 1, {
        description: 'Nouvelle description',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('should block analysis of a meal from menu', async () => {
    mockPrismaService.diaryFood.findUnique.mockResolvedValue({
      ...mockMeal,
      fromMenu: true,
    });

    await expect(mealAnalysisService.analyzeMeal(1, 1)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('should return existing analysis on second call without calling IA again', async () => {
    mockPrismaService.diaryFood.findUnique.mockResolvedValue(mockMeal);
    mockPrismaService.iaAnalyse.findUnique.mockResolvedValue({
      score: 4,
      advices: ['Réduire les produits sucrés'],
      error_message: null,
    });

    const result = await mealAnalysisService.analyzeMeal(1, 1);

    expect(result).toEqual({
      score: 4,
      advices: ['Réduire les produits sucrés'],
      maxScore: 7,
    });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('should throw NotFoundException when trying to analyze another user meal', async () => {
    mockPrismaService.diaryFood.findUnique.mockResolvedValue({
      ...mockMeal,
      userId: 2,
    });

    await expect(mealAnalysisService.analyzeMeal(1, 1)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('should call IA only once when analyzeMeal is called twice on the same meal', async () => {
    mockPrismaService.diaryFood.findUnique.mockResolvedValue(mockMeal);
    mockPrismaService.iaAnalyse.findUnique
      .mockResolvedValueOnce(null) // premier appel : pas encore d'analyse
      .mockResolvedValueOnce({
        // deuxième appel : analyse déjà en base
        score: 5,
        advices: ['Ajouter un fruit'],
        error_message: null,
      });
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

    const first = await mealAnalysisService.analyzeMeal(1, 1);
    const second = await mealAnalysisService.analyzeMeal(1, 1);

    expect(first).toEqual({
      score: 5,
      advices: ['Ajouter un fruit'],
      maxScore: 7,
    });
    expect(second).toEqual({
      score: 5,
      advices: ['Ajouter un fruit'],
      maxScore: 7,
    });
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('should block analysis of a meal added from menu to diary', async () => {
    mockPrismaService.diaryFood.create.mockResolvedValue({
      ...mockMeal,
      fromMenu: true,
      description: null,
    });
    mockPrismaService.diaryFood.findUnique.mockResolvedValue({
      ...mockMeal,
      fromMenu: true,
      description: null,
    });

    await expect(mealAnalysisService.analyzeMeal(1, 1)).rejects.toThrow(
      ForbiddenException,
    );

    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('should send text content to IA when meal has description only', async () => {
    mockPrismaService.diaryFood.findUnique.mockResolvedValue({
      ...mockMeal,
      description: 'Poulet riz légumes',
      photos: [],
    });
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
                    arguments: JSON.stringify({ score: 5, advices: [] }),
                  },
                },
              ],
            },
          },
        ],
      }),
    });

    await mealAnalysisService.analyzeMeal(1, 1);

    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    const userMessage = body.messages.find((m: any) => m.role === 'user');
    expect(typeof userMessage.content).toBe('string');
    expect(userMessage.content).toContain('Poulet riz légumes');
  });

  it('should send image content to IA when meal has photo only', async () => {
    mockPrismaService.diaryFood.findUnique.mockResolvedValue({
      ...mockMeal,
      description: null,
      photos: ['https://cloudinary.com/photo.jpg'],
    });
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
                    arguments: JSON.stringify({ score: 4, advices: [] }),
                  },
                },
              ],
            },
          },
        ],
      }),
    });

    await mealAnalysisService.analyzeMeal(1, 1);

    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    const userMessage = body.messages.find((m: any) => m.role === 'user');
    expect(Array.isArray(userMessage.content)).toBe(true);
    expect(userMessage.content.some((c: any) => c.type === 'image_url')).toBe(
      true,
    );
    expect(userMessage.content.some((c: any) => c.type === 'text')).toBe(true);
  });

  it('should send text and image content to IA when meal has both description and photo', async () => {
    mockPrismaService.diaryFood.findUnique.mockResolvedValue({
      ...mockMeal,
      description: 'Poulet riz légumes',
      photos: ['https://cloudinary.com/photo.jpg'],
    });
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
                      score: 6,
                      advices: ['Félicitations'],
                    }),
                  },
                },
              ],
            },
          },
        ],
      }),
    });

    await mealAnalysisService.analyzeMeal(1, 1);

    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    const userMessage = body.messages.find((m: any) => m.role === 'user');
    expect(Array.isArray(userMessage.content)).toBe(true);
    expect(
      userMessage.content.some(
        (c: any) => c.type === 'text' && c.text.includes('Poulet riz légumes'),
      ),
    ).toBe(true);
    expect(userMessage.content.some((c: any) => c.type === 'image_url')).toBe(
      true,
    );
  });
});
