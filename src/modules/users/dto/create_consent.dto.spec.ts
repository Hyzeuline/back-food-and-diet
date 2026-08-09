import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateConsentDto } from './create_consent.dto';

describe('CreateConsentDto', () => {
  const validPayload = {
    cguVersion: '1.0',
    consentHealthData: true,
  };

  it('should pass validation with a valid payload', async () => {
    const dto = plainToInstance(CreateConsentDto, validPayload);

    const errors = await validate(dto);

    expect(errors).toHaveLength(0);
  });

  it('should fail when consentHealthData is false', async () => {
    const dto = plainToInstance(CreateConsentDto, {
      ...validPayload,
      consentHealthData: false,
    });

    const errors = await validate(dto);

    const consentError = errors.find((e) => e.property === 'consentHealthData');
    expect(consentError?.constraints).toHaveProperty('equals');
  });

  it('should fail when consentHealthData is missing', async () => {
    const dto = plainToInstance(CreateConsentDto, {
      cguVersion: '1.0',
    });

    const errors = await validate(dto);

    expect(errors.some((e) => e.property === 'consentHealthData')).toBe(true);
  });

  it('should fail when cguVersion is empty', async () => {
    const dto = plainToInstance(CreateConsentDto, {
      ...validPayload,
      cguVersion: '',
    });

    const errors = await validate(dto);

    const cguError = errors.find((e) => e.property === 'cguVersion');
    expect(cguError?.constraints).toHaveProperty('isNotEmpty');
  });
});
