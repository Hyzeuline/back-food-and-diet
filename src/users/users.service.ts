import * as argon2 from 'argon2';
import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateUserDto } from './dto/create_user.dto';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import { UpdateUserDto } from './dto/update_user.dto';
import { I18nService } from 'nestjs-i18n';
import { JwtService } from '@nestjs/jwt';
import { LoginUserDto } from './dto/login_user.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly i18n: I18nService,
    private readonly jwt: JwtService,
  ) {}
  async findById(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });
    if (!user) {
      throw new NotFoundException(this.i18n.t('events.userNotFound'));
    }
    return user;
  }

  async findByEmail(email: string) {
    const user = await this.prisma.user.findUnique({
      where: { email },
    });
    return user;
  }

  async create(createUserDto: CreateUserDto) {
    try {
      const hash = await argon2.hash(createUserDto.password);
      const data = {
        email: createUserDto.email,
        username: createUserDto.username,
        hash: hash,
      };
      return await this.prisma.user.create({ data });
    } catch (error) {
      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(this.i18n.t('events.emailAlreadyExist'));
      }
      throw error;
    }
  }

  async login(loginUserDto: LoginUserDto) {
    const user = await this.findByEmail(loginUserDto.email);
    if (!user || !(await argon2.verify(user.hash, loginUserDto.password))) {
      throw new UnauthorizedException(
        this.i18n.t('events.passwordOrEmailInvalid'),
      );
    }
    const payload = { id: user.id, username: user.username, email: user.email };
    const token = await this.jwt.signAsync(payload);
    return { token: token };
  }

  async update(id: number, updateUserDto: UpdateUserDto) {
    await this.findById(id);
    return this.prisma.user.update({ where: { id }, data: updateUserDto });
  }

  async remove(id: number) {
    await this.findById(id);
    return this.prisma.user.delete({ where: { id } });
  }
}
