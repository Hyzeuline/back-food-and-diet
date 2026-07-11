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

    return this.prisma.diaryFood.findMany({
      where: { userId, date: day },
      orderBy: { mealType: 'asc' },
    });
  }

  async createMeal(
    userId: number,
    createMealDto: CreateMealDto,
    file?: Express.Multer.File,
  ) {
    if (!createMealDto.description && !file) {
      throw new BadRequestException(
        this.i18n.t('events.diaryFood.descriptionOrPhotoRequired'),
      );
    }

    let photo: string | undefined;

    if (file) {
      const uploadResponse = await this.cloudinaryService.upload(file, userId);
      photo = uploadResponse.secure_url;
    }

    return this.prisma.diaryFood.create({
      data: { ...createMealDto, userId, photo },
    });
  }

  async updateMeal(id: number, updateMealDto: UpdateMealDto) {
    const meal = await this.prisma.diaryFood.findUnique({
      where: { id },
      include: { iaAnalyse: true },
    });

    if (!meal) {
      throw new NotFoundException(this.i18n.t('events.diaryFood.mealNotFound'));
    }

    if (meal.iaAnalyse) {
      throw new ForbiddenException(
        this.i18n.t('events.diaryFood.mealAlreadyAnalysed'),
      );
    }

    const resultingDescription =
      updateMealDto.description !== undefined
        ? updateMealDto.description
        : meal.description;
    const resultingPhoto =
      updateMealDto.photo !== undefined ? updateMealDto.photo : meal.photo;

    if (!resultingDescription && !resultingPhoto) {
      throw new BadRequestException(
        this.i18n.t('events.diaryFood.descriptionOrPhotoRequired'),
      );
    }

    return this.prisma.diaryFood.update({
      where: { id },
      data: updateMealDto,
    });
  }

  async remove(id: number) {
    await this.findById(id);
    return this.prisma.diaryFood.delete({ where: { id } });
  }
}
