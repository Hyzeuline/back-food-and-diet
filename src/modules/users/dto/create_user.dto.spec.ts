import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateUserDto } from './create_user.dto';

describe('CreateUserDto', () => {
  const validPayload = {
    email: 'iseline@gmail.com',
    username: 'iseline',
    password: 'password1234',
    cguVersion: '1.0',
    consentHealthData: true,
  };

  it('should pass validation with a valid payload', async () => {
    const dto = plainToInstance(CreateUserDto, validPayload);

    const errors = await validate(dto);

    expect(errors).toHaveLength(0);
  });

  it('should fail when consentHealthData is false', async () => {
    const dto = plainToInstance(CreateUserDto, {
      ...validPayload,
      consentHealthData: false,
    });

    const errors = await validate(dto);

    const consentError = errors.find((e) => e.property === 'consentHealthData');
    expect(consentError?.constraints).toHaveProperty('equals');
  });

  it('should fail when consentHealthData is missing', async () => {
    const dto = plainToInstance(CreateUserDto, {
      email: validPayload.email,
      username: validPayload.username,
      password: validPayload.password,
      cguVersion: validPayload.cguVersion,
    });

    const errors = await validate(dto);

    expect(errors.some((e) => e.property === 'consentHealthData')).toBe(true);
  });

  it('should fail when cguVersion is empty', async () => {
    const dto = plainToInstance(CreateUserDto, {
      ...validPayload,
      cguVersion: '',
    });

    const errors = await validate(dto);

    const cguError = errors.find((e) => e.property === 'cguVersion');
    expect(cguError?.constraints).toHaveProperty('isNotEmpty');
  });

  it('should fail when email is invalid', async () => {
    const dto = plainToInstance(CreateUserDto, {
      ...validPayload,
      email: 'not-an-email',
    });

    const errors = await validate(dto);

    const emailError = errors.find((e) => e.property === 'email');
    expect(emailError?.constraints).toHaveProperty('isEmail');
  });

  it('should fail when password is too short', async () => {
    const dto = plainToInstance(CreateUserDto, {
      ...validPayload,
      password: 'short',
    });

    const errors = await validate(dto);

    const passwordError = errors.find((e) => e.property === 'password');
    expect(passwordError?.constraints).toHaveProperty('minLength');
  });
});
