import { Transform } from 'class-transformer';
import {
  IsArray,
  IsDate,
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
} from 'class-validator';
import { MealType } from 'generated/prisma/client';
import { i18nValidationMessage } from 'nestjs-i18n';

export class UpdateMealDto {
  @Transform(({ value }: { value: string }) => new Date(value))
  @IsDate({ message: i18nValidationMessage('events.diaryFood.dateInvalid') })
  @IsOptional()
  date?: Date;

  @IsEnum(MealType, {
    message: i18nValidationMessage('events.diaryFood.mealTypeInvalid'),
  })
  @IsOptional()
  mealType?: MealType;

  @IsString()
  @IsOptional()
  description?: string;

  @Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : value;
    } catch {
      return value;
    }
  })
  @IsArray()
  @IsUrl({}, { each: true })
  @IsOptional()
  photos?: string[];
}
