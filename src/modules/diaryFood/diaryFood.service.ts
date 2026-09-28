import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DateTime } from 'luxon';
import { I18nService } from 'nestjs-i18n';
import { PrismaService } from 'src/prisma/prisma.service';
import { CloudinaryService } from './cloudinary.service';
import { CreateMealDto } from './dto/create_meal.dto';
import { UpdateMealDto } from './dto/update_meal.dto';

@Injectable()
export class DiaryFoodService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly i18n: I18nService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  async findById(id: number) {
    const meal = await this.prisma.diaryFood.findUnique({ where: { id } });
    if (!meal)
      throw new NotFoundException(this.i18n.t('events.diaryFood.mealNotFound'));
    return meal;
  }

  async findByDate(userId: number, date: Date) {
    const day = DateTime.fromJSDate(date, { zone: 'utc' })
      .startOf('day')
      .toJSDate();

    const meals = await this.prisma.diaryFood.findMany({
      where: { userId, date: day },
      orderBy: { mealType: 'asc' },
      include: { iaAnalyse: { select: { score: true, advices: true } } },
    });

    return meals.map(({ iaAnalyse, ...meal }) => ({
      ...meal,
      analysis: iaAnalyse ?? null,
    }));
  }

  async createMeal(
    userId: number,
    createMealDto: CreateMealDto,
    files?: Express.Multer.File[],
  ) {
    if (!createMealDto.description && (!files || files.length === 0)) {
      throw new BadRequestException(
        this.i18n.t('events.diaryFood.descriptionOrPhotoRequired'),
      );
    }

    const photos = files
      ? await Promise.all(
          files.map(async (file) => {
            const uploadResponse = await this.cloudinaryService.upload(
              file,
              userId,
            );
            return uploadResponse.secure_url;
          }),
        )
      : [];

    return this.prisma.diaryFood.create({
      data: { ...createMealDto, userId, photos },
    });
  }

  async updateMeal(
    id: number,
    userId: number,
    updateMealDto: UpdateMealDto,
    files?: Express.Multer.File[],
  ) {
    const meal = await this.prisma.diaryFood.findUnique({
      where: { id },
      include: { iaAnalyse: true },
    });

    if (!meal || meal.userId !== userId) {
      throw new NotFoundException(this.i18n.t('events.diaryFood.mealNotFound'));
    }

    if (meal.iaAnalyse) {
      throw new ForbiddenException(
        this.i18n.t('events.diaryFood.mealAlreadyAnalysed'),
      );
    }

    const uploadedPhotos = files?.length
      ? await Promise.all(
          files.map(async (file) => {
            const uploadResponse = await this.cloudinaryService.upload(
              file,
              meal.userId,
            );
            return uploadResponse.secure_url;
          }),
        )
      : [];

    const resultingDescription =
      updateMealDto.description !== undefined
        ? updateMealDto.description
        : meal.description;
    const keptPhotos =
      updateMealDto.photos !== undefined ? updateMealDto.photos : meal.photos;
    const resultingPhotos = [...keptPhotos, ...uploadedPhotos];

    if (!resultingDescription && resultingPhotos.length === 0) {
      throw new BadRequestException(
        this.i18n.t('events.diaryFood.descriptionOrPhotoRequired'),
      );
    }

    return this.prisma.diaryFood.update({
      where: { id },
      data: { ...updateMealDto, photos: resultingPhotos },
    });
  }

  async remove(id: number, userId: number) {
    const meal = await this.prisma.diaryFood.findUnique({ where: { id } });
    if (!meal || meal.userId !== userId)
      throw new NotFoundException(this.i18n.t('events.diaryFood.mealNotFound'));
    return this.prisma.diaryFood.delete({ where: { id } });
  }
}
