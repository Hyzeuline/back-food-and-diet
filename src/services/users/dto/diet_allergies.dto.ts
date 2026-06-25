import { Allergies, Diet } from 'generated/prisma/client';
import { IsArray, IsEnum, IsNotEmpty } from 'class-validator';

export class UpdateDietAllergiesDto {
  @IsEnum(Diet)
  @IsNotEmpty()
  diet: Diet;

  @IsArray()
  @IsEnum(Allergies, { each: true })
  allergies: Allergies[];
}

export class GetDietAllergiesDto {
  @IsEnum(Diet)
  @IsNotEmpty()
  diet: Diet;

  @IsArray()
  @IsEnum(Allergies, { each: true })
  allergies: Allergies[];
}
