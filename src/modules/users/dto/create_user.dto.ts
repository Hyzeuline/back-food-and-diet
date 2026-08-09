import {
  Equals,
  IsBoolean,
  IsEmail,
  IsNotEmpty,
  IsString,
  MinLength,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class CreateUserDto {
  @IsEmail({}, { message: i18nValidationMessage('events.user.invalidEmail') })
  @IsNotEmpty()
  email: string;
  @IsString()
  @IsNotEmpty()
  @MinLength(2, {
    message: i18nValidationMessage('events.user.usernameLength'),
  })
  username: string;
  @IsString()
  @IsNotEmpty()
  @MinLength(12, {
    message: i18nValidationMessage('events.user.lengthPassword'),
  })
  password: string;
  @IsString()
  @IsNotEmpty({
    message: i18nValidationMessage('events.user.cguVersionRequired'),
  })
  cguVersion: string;
  @IsBoolean()
  @Equals(true, {
    message: i18nValidationMessage('events.user.consentRequired'),
  })
  consentHealthData: boolean;
}
