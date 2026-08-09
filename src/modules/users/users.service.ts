import * as argon2 from 'argon2';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateUserDto } from './dto/create_user.dto';
import { CreateConsentDto } from './dto/create_consent.dto';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import { UpdateUserDto } from './dto/update_user.dto';
import { Diet } from 'generated/prisma/client';
import { I18nService } from 'nestjs-i18n';
import { JwtService } from '@nestjs/jwt';
import { LoginUserDto } from './dto/login_user.dto';
import { MailService } from './mail.service';
import {
  UpdateDietAllergiesDto,
  GetDietAllergiesDto,
} from './dto/diet_allergies.dto';

const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly i18n: I18nService,
    private readonly jwt: JwtService,
    private readonly mailService: MailService,
  ) {}

  async findById(id: number) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user)
      throw new NotFoundException(this.i18n.t('events.user.userNotFound'));
    return user;
  }

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async create(createUserDto: CreateUserDto) {
    try {
      const hash = await argon2.hash(createUserDto.password);
      const user = await this.prisma.user.create({
        data: {
          email: createUserDto.email,
          username: createUserDto.username,
          hash,
          diet: Diet.omnivore,
          allergies: [],
          consents: {
            create: {
              cguVersion: createUserDto.cguVersion,
              consentHealthData: createUserDto.consentHealthData,
            },
          },
        },
        select: { id: true, email: true, username: true },
      });
      const token = await this.jwt.signAsync({
        id: user.id,
        username: user.username,
        email: user.email,
      });
      return { token };
    } catch (error) {
      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          this.i18n.t('events.user.emailAlreadyExist'),
        );
      }
      throw error;
    }
  }

  async login(loginUserDto: LoginUserDto) {
    const user = await this.findByEmail(loginUserDto.email);
    if (!user || !(await argon2.verify(user.hash, loginUserDto.password))) {
      throw new UnauthorizedException(
        this.i18n.t('events.user.passwordOrEmailInvalid'),
      );
    }
    const token = await this.jwt.signAsync({
      id: user.id,
      username: user.username,
      email: user.email,
    });
    const latestConsent = await this.prisma.consent.findFirst({
      where: { userId: user.id },
      orderBy: { acceptedAt: 'desc' },
      select: { cguVersion: true },
    });
    return { token, cguVersion: latestConsent?.cguVersion ?? null };
  }

  async acceptConsent(userId: number, createConsentDto: CreateConsentDto) {
    await this.findById(userId);
    return this.prisma.consent.create({
      data: {
        userId,
        cguVersion: createConsentDto.cguVersion,
        consentHealthData: createConsentDto.consentHealthData,
      },
      select: {
        id: true,
        cguVersion: true,
        consentHealthData: true,
        acceptedAt: true,
      },
    });
  }

  async update(id: number, updateUserDto: UpdateUserDto) {
    await this.findById(id);
    return this.prisma.user.update({
      where: { id },
      data: updateUserDto,
      select: { id: true, username: true, email: true },
    });
  }

  async getDietAllergies(id: number): Promise<GetDietAllergiesDto> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { diet: true, allergies: true },
    });
    if (!user)
      throw new NotFoundException(this.i18n.t('events.user.userNotFound'));
    return user;
  }

  async updateDietAllergies(
    id: number,
    updateDietAllergiesDto: UpdateDietAllergiesDto,
  ) {
    await this.findById(id);
    return this.prisma.user.update({
      where: { id },
      data: updateDietAllergiesDto,
      select: { id: true, diet: true, allergies: true },
    });
  }

  async remove(id: number) {
    await this.findById(id);
    return this.prisma.user.delete({ where: { id } });
  }

  async forgotPassword(email: string): Promise<void> {
    const user = await this.findByEmail(email);
    if (!user) return;

    await this.prisma.$transaction([
      this.prisma.passwordResetToken.updateMany({
        where: { userId: user.id, used: false },
        data: { used: true },
      }),
      this.prisma.passwordResetToken.deleteMany({
        where: {
          userId: user.id,
          OR: [{ used: true }, { expiresAt: { lt: new Date() } }],
        },
      }),
    ]);

    const token = await this.jwt.signAsync({ userId: user.id });
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

    await this.prisma.passwordResetToken.create({
      data: { token, userId: user.id, expiresAt },
    });

    await this.mailService.sendPasswordReset(email, token);
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    const resetToken = await this.prisma.passwordResetToken.findUnique({
      where: { token },
    });

    if (!resetToken || resetToken.used || resetToken.expiresAt < new Date()) {
      throw new BadRequestException(this.i18n.t('events.user.invalidToken'));
    }

    const hash = await argon2.hash(newPassword);

    await this.prisma.user.update({
      where: { id: resetToken.userId },
      data: { hash },
    });

    await this.prisma.passwordResetToken.update({
      where: { id: resetToken.id },
      data: { used: true },
    });
  }
}
