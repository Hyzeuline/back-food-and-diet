import { Transform } from 'class-transformer';
import { IsDate, IsEnum, IsOptional, IsString } from 'class-validator';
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

  @IsString()
  @IsOptional()
  photo?: string;
}
