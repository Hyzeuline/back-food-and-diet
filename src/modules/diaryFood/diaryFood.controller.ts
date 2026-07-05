import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Request } from 'express';
import { JwtGuard } from 'src/guards/jwt.guard';
import { DiaryFoodService } from './diaryFood.service';
import { CreateMealDto } from './dto/create_meal.dto';
import { UpdateMealDto } from './dto/update_meal.dto';

interface RequestWithUser extends Request {
  user: { id: number; email: string; username: string };
}

@Controller('diary-food')
export class DiaryFoodController {
  constructor(private readonly diaryFoodService: DiaryFoodService) {}

  @Get()
  @UseGuards(JwtGuard)
  @HttpCode(200)
  findByDate(@Req() req: RequestWithUser, @Query('date') date: string) {
    return this.diaryFoodService.findByDate(req.user.id, new Date(date));
  }

  @Post()
  @UseGuards(JwtGuard)
  @HttpCode(201)
  @UseInterceptors(FileInterceptor('photo'))
  createMeal(
    @Req() req: RequestWithUser,
    @Body() createMealDto: CreateMealDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.diaryFoodService.createMeal(req.user.id, createMealDto, file);
  }

  @Patch(':id')
  @UseGuards(JwtGuard)
  @HttpCode(200)
  updateMeal(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateMealDto: UpdateMealDto,
  ) {
    return this.diaryFoodService.updateMeal(id, updateMealDto);
  }

  @Delete(':id')
  @UseGuards(JwtGuard)
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.diaryFoodService.remove(id);
  }
}
