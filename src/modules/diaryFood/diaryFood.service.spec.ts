import { Test } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { I18nService } from 'nestjs-i18n';
import { PrismaService } from '../../prisma/prisma.service';
import { DiaryFoodService } from './diaryFood.service';
import { CloudinaryService } from './cloudinary.service';
import { MealType } from 'generated/prisma/client';

describe('DiaryFoodService', () => {
  let service: DiaryFoodService;

  const mockPrismaService = {
    diaryFood: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  const mockI18nService = {
    t: jest.fn().mockReturnValue('message traduit'),
  };

  const mockCloudinaryService = {
    upload: jest
      .fn()
      .mockResolvedValue({ secure_url: 'https://cloudinary.com/photo.jpg' }),
  };

  const mockMeal = {
    id: 1,
    date: new Date('2026-06-25'),
    mealType: MealType.main_meal,
    description: 'Steack haché et frites',
    photos: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    userId: 1,
  };

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        DiaryFoodService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: I18nService, useValue: mockI18nService },
        { provide: CloudinaryService, useValue: mockCloudinaryService },
      ],
    }).compile();

    service = module.get<DiaryFoodService>(DiaryFoodService);
    jest.clearAllMocks();
  });

  describe('findById', () => {
    it('should return a meal if it exists', async () => {
      mockPrismaService.diaryFood.findUnique.mockResolvedValue(mockMeal);

      const result = await service.findById(1);

      expect(result).toEqual(mockMeal);
      expect(mockPrismaService.diaryFood.findUnique).toHaveBeenCalledWith({
        where: { id: 1 },
      });
    });

    it('should throw NotFoundException if meal does not exist', async () => {
      mockPrismaService.diaryFood.findUnique.mockResolvedValue(null);

      await expect(service.findById(999)).rejects.toThrow(NotFoundException);
    });
  });

  describe('findByDate', () => {
    it('should return meals for a given userId and date', async () => {
      mockPrismaService.diaryFood.findMany.mockResolvedValue([mockMeal]);

      const result = await service.findByDate(1, new Date('2026-06-25'));

      expect(result).toEqual([{ ...mockMeal, analysis: null }]);
      expect(mockPrismaService.diaryFood.findMany).toHaveBeenCalledWith({
        where: { userId: 1, date: expect.any(Date) },
        orderBy: { mealType: 'asc' },
        include: { iaAnalyse: { select: { score: true, advices: true } } },
      });
    });

    it('should return an empty array if no meals found for that date', async () => {
      mockPrismaService.diaryFood.findMany.mockResolvedValue([]);

      const result = await service.findByDate(1, new Date('2026-01-01'));

      expect(result).toEqual([]);
    });
  });

  describe('createMeal', () => {
    const dto = {
      date: new Date('2026-06-25'),
      mealType: MealType.main_meal,
      description: 'Steack haché et frites',
      fromMenu: false,
    };

    it('should create a meal with description only', async () => {
      mockPrismaService.diaryFood.create.mockResolvedValue(mockMeal);

      const result = await service.createMeal(1, dto);

      expect(result).toEqual(mockMeal);
      expect(mockPrismaService.diaryFood.create).toHaveBeenCalledWith({
        data: { ...dto, userId: 1, photos: [] },
      });
      expect(mockCloudinaryService.upload).not.toHaveBeenCalled();
    });

    it('should upload photo and create meal when file is provided', async () => {
      const file = {
        mimetype: 'image/jpeg',
        buffer: Buffer.from('img'),
      } as Express.Multer.File;
      const mealWithPhoto = {
        ...mockMeal,
        photos: ['https://cloudinary.com/photo.jpg'],
      };

      mockPrismaService.diaryFood.create.mockResolvedValue(mealWithPhoto);

      const result = await service.createMeal(
        1,
        { date: dto.date, mealType: dto.mealType, fromMenu: false },
        [file],
      );

      expect(mockCloudinaryService.upload).toHaveBeenCalledWith(file, 1);
      expect(result.photos[0]).toBe('https://cloudinary.com/photo.jpg');
    });

    it('should throw BadRequestException if neither description nor file is provided', async () => {
      await expect(
        service.createMeal(1, {
          date: dto.date,
          mealType: dto.mealType,
          fromMenu: false,
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockPrismaService.diaryFood.create).not.toHaveBeenCalled();
    });
  });

  describe('updateMeal', () => {
    it('should update a meal successfully', async () => {
      const updatedMeal = { ...mockMeal, description: 'Salade' };
      mockPrismaService.diaryFood.findUnique.mockResolvedValue({
        ...mockMeal,
        iaAnalyse: null,
      });
      mockPrismaService.diaryFood.update.mockResolvedValue(updatedMeal);

      const result = await service.updateMeal(1, 1, { description: 'Salade' });

      expect(result).toEqual(updatedMeal);
      expect(mockPrismaService.diaryFood.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { description: 'Salade', photos: [] },
      });
    });

    it('should throw NotFoundException if meal does not exist', async () => {
      mockPrismaService.diaryFood.findUnique.mockResolvedValue(null);

      await expect(
        service.updateMeal(999, 1, { description: 'Salade' }),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrismaService.diaryFood.update).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException if meal belongs to another user', async () => {
      mockPrismaService.diaryFood.findUnique.mockResolvedValue({
        ...mockMeal,
        userId: 2, // appartient à l'utilisateur 2
        iaAnalyse: null,
      });

      await expect(
        service.updateMeal(1, 1, { description: 'Salade' }),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrismaService.diaryFood.update).not.toHaveBeenCalled();
    });

    it('should throw ForbiddenException if meal is already analysed', async () => {
      mockPrismaService.diaryFood.findUnique.mockResolvedValue({
        ...mockMeal,
        iaAnalyse: { score: 5, advices: [] }, // analyse existante
      });

      await expect(
        service.updateMeal(1, 1, { description: 'Salade' }),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrismaService.diaryFood.update).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException if update would remove both description and photo', async () => {
      const mealWithDescription = {
        ...mockMeal,
        description: 'Steack',
        photos: [],
        iaAnalyse: null,
      };
      mockPrismaService.diaryFood.findUnique.mockResolvedValue(
        mealWithDescription,
      );

      await expect(
        service.updateMeal(1, 1, { description: '' }),
      ).rejects.toThrow(BadRequestException);

      expect(mockPrismaService.diaryFood.update).not.toHaveBeenCalled();
    });

    it('should allow update that removes description if photo remains', async () => {
      const mealWithBoth = {
        ...mockMeal,
        description: 'Steack',
        photos: ['https://cloudinary.com/photo.jpg'],
        iaAnalyse: null,
      };
      const updated = { ...mealWithBoth, description: '' };

      mockPrismaService.diaryFood.findUnique.mockResolvedValue(mealWithBoth);
      mockPrismaService.diaryFood.update.mockResolvedValue(updated);

      const result = await service.updateMeal(1, 1, { description: '' });

      expect(result).toEqual(updated);
      expect(mockPrismaService.diaryFood.update).toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('should delete a meal', async () => {
      mockPrismaService.diaryFood.findUnique.mockResolvedValue(mockMeal);
      mockPrismaService.diaryFood.delete.mockResolvedValue(mockMeal);

      await service.remove(1, 1);

      expect(mockPrismaService.diaryFood.delete).toHaveBeenCalledWith({
        where: { id: 1 },
      });
    });

    it('should throw NotFoundException if meal does not exist', async () => {
      mockPrismaService.diaryFood.findUnique.mockResolvedValue(null);

      await expect(service.remove(999, 1)).rejects.toThrow(NotFoundException);
      expect(mockPrismaService.diaryFood.delete).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException if meal belongs to another user', async () => {
      mockPrismaService.diaryFood.findUnique.mockResolvedValue({
        ...mockMeal,
        userId: 2, // appartient à l'utilisateur 2
      });

      await expect(service.remove(1, 1)).rejects.toThrow(NotFoundException);
      expect(mockPrismaService.diaryFood.delete).not.toHaveBeenCalled();
    });
  });
});
