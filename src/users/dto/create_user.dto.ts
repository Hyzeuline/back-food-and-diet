import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class CreateUserDto {
  @IsEmail({}, { message: i18nValidationMessage('events.invalidEmail') })
  @IsNotEmpty()
  email: string;
  @IsString()
  @IsNotEmpty()
  @MinLength(2, { message: i18nValidationMessage('events.usernameLength') })
  username: string;
  @IsString()
  @IsNotEmpty()
  @MinLength(12, { message: i18nValidationMessage('events.lengthPassword') })
  password: string;
}
