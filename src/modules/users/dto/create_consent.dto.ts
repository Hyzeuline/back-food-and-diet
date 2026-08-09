import { Equals, IsBoolean, IsNotEmpty, IsString } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class CreateConsentDto {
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
