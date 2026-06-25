import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create_user.dto';
import { UpdateUserDto } from './dto/update_user.dto';
import {
  UpdateDietAllergiesDto,
  GetDietAllergiesDto,
} from './dto/diet_allergies.dto';
import { JwtGuard } from 'src/guards/jwt.guard';
import { LoginUserDto } from './dto/login_user.dto';
import { ForgotPasswordDto } from './dto/forgot_password.dto';
import { ResetPasswordDto } from './dto/reset_password.dto';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post('signup')
  @HttpCode(201)
  create(@Body() createUserDto: CreateUserDto) {
    return this.usersService.create(createUserDto);
  }

  @Post('login')
  @HttpCode(201)
  login(@Body() loginUserDto: LoginUserDto) {
    return this.usersService.login(loginUserDto);
  }

  @Post('forgot-password')
  @HttpCode(204)
  forgotPassword(@Body() forgotPasswordDto: ForgotPasswordDto) {
    return this.usersService.forgotPassword(forgotPasswordDto.email);
  }

  @Post('reset-password')
  @HttpCode(204)
  resetPassword(@Body() ResetPasswordDto: ResetPasswordDto) {
    return this.usersService.resetPassword(
      ResetPasswordDto.token,
      ResetPasswordDto.newPassword,
    );
  }

  @Put(':id')
  @UseGuards(JwtGuard)
  @HttpCode(200)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateUserDto: UpdateUserDto,
  ) {
    return this.usersService.update(id, updateUserDto);
  }

  @Get(':id/diet-allergies')
  @UseGuards(JwtGuard)
  @HttpCode(200)
  getDietAllergies(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<GetDietAllergiesDto> {
    return this.usersService.getDietAllergies(id);
  }

  @Put(':id/diet-allergies')
  @UseGuards(JwtGuard)
  @HttpCode(200)
  updateDietAllergies(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateDietAllergiesdto: UpdateDietAllergiesDto,
  ) {
    return this.usersService.updateDietAllergies(id, updateDietAllergiesdto);
  }

  @Delete(':id')
  @UseGuards(JwtGuard)
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.remove(id);
  }
}
