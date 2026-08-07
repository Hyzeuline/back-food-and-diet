import {
  IsBoolean,
  IsDate,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';

import { Transform } from 'class-transformer';
import { i18nValidationMessage } from 'nestjs-i18n';
import { MealType } from 'generated/prisma/client';

export class CreateMealDto {
  @Transform(({ value }: { value: string }) => new Date(value))
  @IsDate({ message: i18nValidationMessage('events.diaryFood.dateInvalid') })
  @IsNotEmpty({
    message: i18nValidationMessage('events.diaryFood.dateMissing'),
  })
  date: Date;

  @IsEnum(MealType, {
    message: i18nValidationMessage('events.diaryFood.mealTypeInvalid'),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('events.diaryFood.mealTypeMissing'),
  })
  mealType: MealType;

  @IsString()
  @IsOptional()
  description?: string;

  @Transform(({ value }: { value: unknown }) => {
    if (typeof value === 'string') return value === 'true';
    return value;
  })
  @IsBoolean()
  @IsOptional()
  fromMenu?: boolean;
}
