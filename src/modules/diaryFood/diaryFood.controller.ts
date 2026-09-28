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
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { Request } from 'express';
import { JwtGuard } from 'src/guards/jwt.guard';
import { DiaryFoodService } from './diaryFood.service';
import { CreateMealDto } from './dto/create_meal.dto';
import { UpdateMealDto } from './dto/update_meal.dto';

interface RequestWithUser extends Request {
  user: { id: number; email: string; username: string };
}

@Controller('diary-food')
@UseGuards(JwtGuard)
export class DiaryFoodController {
  constructor(private readonly diaryFoodService: DiaryFoodService) {}

  @Get()
  @HttpCode(200)
  findByDate(@Req() req: RequestWithUser, @Query('date') date: string) {
    return this.diaryFoodService.findByDate(req.user.id, new Date(date));
  }

  @Post()
  @HttpCode(201)
  @UseInterceptors(FilesInterceptor('photos', 3))
  createMeal(
    @Req() req: RequestWithUser,
    @Body() createMealDto: CreateMealDto,
    @UploadedFiles() files?: Express.Multer.File[],
  ) {
    return this.diaryFoodService.createMeal(req.user.id, createMealDto, files);
  }

  @Patch(':id')
  @HttpCode(200)
  @UseInterceptors(FilesInterceptor('photos', 3))
  updateMeal(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateMealDto: UpdateMealDto,
    @Req() req: RequestWithUser,
    @UploadedFiles() files?: Express.Multer.File[],
  ) {
    return this.diaryFoodService.updateMeal(
      id,
      req.user.id,
      updateMealDto,
      files,
    );
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe) id: number, @Req() req: RequestWithUser) {
    return this.diaryFoodService.remove(id, req.user.id);
  }
}
