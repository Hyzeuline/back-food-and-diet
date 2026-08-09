import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { UsersService } from './users.service';
import { I18nService } from 'nestjs-i18n';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Diet } from 'generated/prisma/client';
import { MailService } from './mail.service';

describe('UsersService (avec Prisma)', () => {
  let service: UsersService;

  const mockPrismaService = {
    user: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    passwordResetToken: {
      updateMany: jest.fn(),
      deleteMany: jest.fn(),
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    consent: {
      create: jest.fn(),
      findFirst: jest.fn(),
    },
    $transaction: jest.fn().mockImplementation((ops) => Promise.all(ops)),
  };

  const mockI18nService = {
    t: jest.fn().mockReturnValue('message traduit'),
  };

  const mockJwtService = {
    signAsync: jest.fn().mockResolvedValue('fake_token'),
    verify: jest.fn(),
  };

  const mockMailService = {
    sendPasswordReset: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        { provide: I18nService, useValue: mockI18nService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: MailService, useValue: mockMailService },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);

    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a user with its first consent and return it', async () => {
      const dto = {
        email: 'iseline@gmail.com',
        username: 'iseline',
        password: 'password',
        cguVersion: '1.0',
        consentHealthData: true,
      };
      const created = {
        id: 1,
        email: dto.email,
        username: dto.username,
        hash: 'hashed_password',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrismaService.user.create.mockResolvedValue(created);
      mockJwtService.signAsync.mockResolvedValue('generated_token');

      const result = await service.create(dto);

      expect(result).toEqual({ token: expect.any(String) });
      expect(mockPrismaService.user.create).toHaveBeenCalledWith({
        data: {
          email: dto.email,
          username: dto.username,
          hash: expect.any(String),
          diet: Diet.omnivore,
          allergies: [],
          consents: {
            create: {
              cguVersion: dto.cguVersion,
              consentHealthData: dto.consentHealthData,
            },
          },
        },
        select: { id: true, email: true, username: true },
      });
    });
  });

  describe('login', () => {
    it('should connect the user and return the latest accepted cgu version', async () => {
      const dto = {
        email: 'iseline@gmail.com',
        password: 'password',
      };
      const mockUser = {
        id: 1,
        email: dto.email,
        username: 'iseline',
        hash: await argon2.hash(dto.password),
      };

      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaService.consent.findFirst.mockResolvedValue({
        cguVersion: '1.0',
      });
      mockJwtService.signAsync.mockResolvedValue('generated_token');

      const result = await service.login(dto);
      expect(result).toEqual({
        token: expect.any(String),
        cguVersion: '1.0',
      });
      expect(mockJwtService.signAsync).toHaveBeenCalledWith({
        id: mockUser.id,
        email: mockUser.email,
        username: mockUser.username,
      });
    });

    it('should return a null cgu version when the user never consented', async () => {
      const dto = {
        email: 'iseline@gmail.com',
        password: 'password',
      };
      const mockUser = {
        id: 1,
        email: dto.email,
        username: 'iseline',
        hash: await argon2.hash(dto.password),
      };

      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaService.consent.findFirst.mockResolvedValue(null);

      const result = await service.login(dto);
      expect(result).toEqual({
        token: expect.any(String),
        cguVersion: null,
      });
    });
  });

  describe('acceptConsent', () => {
    it('should create a new consent for an existing user', async () => {
      const mockUser = {
        id: 1,
        email: 'iseline@gmail.com',
        username: 'iseline',
        hash: 'hash',
      };
      const dto = { cguVersion: '2.0', consentHealthData: true };
      const created = { id: 5, userId: 1, ...dto, acceptedAt: new Date() };

      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaService.consent.create.mockResolvedValue(created);

      const result = await service.acceptConsent(1, dto);

      expect(result).toEqual(created);
      expect(mockPrismaService.consent.create).toHaveBeenCalledWith({
        data: {
          userId: 1,
          cguVersion: dto.cguVersion,
          consentHealthData: dto.consentHealthData,
        },
        select: {
          id: true,
          cguVersion: true,
          consentHealthData: true,
          acceptedAt: true,
        },
      });
    });

    it('should throw NotFoundException if user does not exist', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(
        service.acceptConsent(999, {
          cguVersion: '1.0',
          consentHealthData: true,
        }),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrismaService.consent.create).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('should update username if the user is connected', async () => {
      const dto = {
        username: 'new username',
      };
      const mockUser = {
        id: 1,
        email: 'iseline@gmail.com',
        username: 'iseline',
        hash: 'hashed_password',
      };
      const updatedUser = {
        ...mockUser,
        username: dto.username,
      };

      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaService.user.update.mockResolvedValue(updatedUser);

      const result = await service.update(1, dto);

      expect(result).toEqual(updatedUser);
      expect(mockPrismaService.user.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: dto,
        select: { id: true, username: true, email: true },
      });
    });
  });

  describe('getDietAllergies', () => {
    it('should return diet and allergies of the user', async () => {
      const mockResult = { diet: Diet.omnivore, allergies: [] };
      mockPrismaService.user.findUnique.mockResolvedValue(mockResult);

      const result = await service.getDietAllergies(1);

      expect(result).toEqual(mockResult);
      expect(mockPrismaService.user.findUnique).toHaveBeenCalledWith({
        where: { id: 1 },
        select: { diet: true, allergies: true },
      });
    });

    it('should throw NotFoundException if user does not exist', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.getDietAllergies(999)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('updateDietAllergies', () => {
    it('should update and return diet and allergies of the user', async () => {
      const mockUser = {
        id: 1,
        email: 'iseline@gmail.com',
        hash: 'hash',
        username: 'iseline',
      };
      const dto = { diet: Diet.vegetarian, allergies: [] };
      const mockResult = { id: 1, ...dto };

      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaService.user.update.mockResolvedValue(mockResult);

      const result = await service.updateDietAllergies(1, dto);

      expect(result).toEqual(mockResult);
      expect(mockPrismaService.user.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: dto,
        select: { id: true, diet: true, allergies: true },
      });
    });

    it('should throw NotFoundException if user does not exist', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(
        service.updateDietAllergies(999, {
          diet: Diet.vegetarian,
          allergies: [],
        }),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrismaService.user.update).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('should delete a user', async () => {
      const mockUser = {
        id: 1,
        email: 'iseline@gmail.com',
        username: 'iseline',
        hash: 'hashed_password',
      };
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser.id);
      mockPrismaService.user.delete.mockResolvedValue(mockUser);

      await service.remove(1);

      expect(mockPrismaService.user.delete).toHaveBeenCalledWith({
        where: { id: 1 },
      });
    });

    it('should throw NotFoundException if user does not exist', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.remove(999)).rejects.toThrow(NotFoundException);
      expect(mockPrismaService.user.delete).not.toHaveBeenCalled();
    });
  });

  describe('forgotPassword', () => {
    it('should return without doing anything if user does not exist', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await service.forgotPassword('unknown@gmail.com');

      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
      expect(mockMailService.sendPasswordReset).not.toHaveBeenCalled();
    });

    it('should invalidate existing tokens and create a new one', async () => {
      const mockUser = {
        id: 1,
        email: 'iseline@gmail.com',
        username: 'iseline',
        hash: 'hash',
      };
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaService.passwordResetToken.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.passwordResetToken.deleteMany.mockResolvedValue({
        count: 0,
      });
      mockPrismaService.passwordResetToken.create.mockResolvedValue({});
      mockJwtService.signAsync.mockResolvedValue('reset_token');

      await service.forgotPassword('iseline@gmail.com');

      expect(mockPrismaService.$transaction).toHaveBeenCalled();
      expect(mockPrismaService.passwordResetToken.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: mockUser.id,
          token: 'reset_token',
        }),
      });
      expect(mockMailService.sendPasswordReset).toHaveBeenCalledWith(
        'iseline@gmail.com',
        'reset_token',
      );
    });
  });

  describe('resetPassword', () => {
    const mockResetToken = {
      id: 1,
      token: 'valid_token',
      used: false,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      userId: 1,
    };

    it('should throw BadRequestException if token does not exist', async () => {
      mockPrismaService.passwordResetToken.findUnique.mockResolvedValue(null);

      await expect(
        service.resetPassword('invalid_token', 'NewPassword123.'),
      ).rejects.toThrow(BadRequestException);
      expect(mockPrismaService.user.update).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException if token is already used', async () => {
      mockPrismaService.passwordResetToken.findUnique.mockResolvedValue({
        ...mockResetToken,
        used: true,
      });

      await expect(
        service.resetPassword('valid_token', 'NewPassword123.'),
      ).rejects.toThrow(BadRequestException);
      expect(mockPrismaService.user.update).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException if token is expired', async () => {
      mockPrismaService.passwordResetToken.findUnique.mockResolvedValue({
        ...mockResetToken,
        expiresAt: new Date(Date.now() - 1000),
      });

      await expect(
        service.resetPassword('valid_token', 'NewPassword123.'),
      ).rejects.toThrow(BadRequestException);
      expect(mockPrismaService.user.update).not.toHaveBeenCalled();
    });

    it('should update password and mark token as used', async () => {
      mockPrismaService.passwordResetToken.findUnique.mockResolvedValue(
        mockResetToken,
      );
      mockPrismaService.user.update.mockResolvedValue({});
      mockPrismaService.passwordResetToken.update.mockResolvedValue({});

      await service.resetPassword('valid_token', 'NewPassword123.');

      expect(mockPrismaService.user.update).toHaveBeenCalledWith({
        where: { id: mockResetToken.userId },
        data: { hash: expect.any(String) },
      });
      expect(mockPrismaService.passwordResetToken.update).toHaveBeenCalledWith({
        where: { id: mockResetToken.id },
        data: { used: true },
      });
    });
  });
});
