import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  username?: string;
  @IsEmail({}, { message: i18nValidationMessage('events.invalidEmail') })
  @IsNotEmpty()
  email?: string;
}
