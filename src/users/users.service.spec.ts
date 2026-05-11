import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from './users.service';
import { I18nService } from 'nestjs-i18n';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { NotFoundException } from '@nestjs/common';

describe('UsersService (avec Prisma)', () => {
  let service: UsersService;
  let prisma: PrismaService;

  const mockPrismaService = {
    user: {
      create: jest.fn(),
      findUnique: jest.fn(),
      login: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  const mockI18nService = {
    t: jest.fn().mockReturnValue('message traduit'),
  };

  const mockJwtService = {
    signAsync: jest.fn().mockResolvedValue('fake_token'),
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
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    prisma = module.get<PrismaService>(PrismaService);

    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a user and return it', async () => {
      const dto = {
        email: 'iseline@gmail.com',
        username: 'iseline',
        password: 'Iselinevoison74.',
      };
      const created = {
        id: 1,
        ...dto,
        hash: 'hashed_password',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrismaService.user.create.mockResolvedValue(created);

      const result = await service.create(dto);

      expect(result).toEqual(created);
      expect(mockPrismaService.user.create).toHaveBeenCalledWith({
        data: {
          email: dto.email,
          username: dto.username,
          hash: expect.any(String),
        },
      });
    });
  });

  describe('login', () => {
    it('should connect the user if his account exist', async () => {
      const dto = {
        email: 'iseline@gmail.com',
        password: 'Iselinevoison74.',
      };
      const mockUser = {
        id: 1,
        email: dto.email,
        username: 'iseline',
        hash: await argon2.hash(dto.password),
      };

      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      mockJwtService.signAsync.mockResolvedValue('generated_token');

      const result = await service.login(dto);
      expect(result).toEqual(expect.any(String));
      expect(mockJwtService.signAsync).toHaveBeenCalledWith({
        id: mockUser.id,
        email: mockUser.email,
      });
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
      });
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
});
