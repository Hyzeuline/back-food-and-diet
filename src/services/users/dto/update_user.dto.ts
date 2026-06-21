import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  username?: string;
  @IsOptional()
  @IsEmail({}, { message: i18nValidationMessage('events.user.invalidEmail') })
  email?: string;
}
