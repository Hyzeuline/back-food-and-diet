import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtGuard } from 'src/guards/jwt.guard';
import { MealAnalysisService } from './iaAnalyse.service';

interface RequestWithUser extends Request {
  user: { id: number; email: string; username: string };
}

@Controller('meal-analysis')
@UseGuards(JwtGuard)
export class MealAnalysisController {
  constructor(private readonly mealAnalysisService: MealAnalysisService) {}

  @Post(':diaryFoodId')
  @HttpCode(201)
  analyzeMeal(
    @Param('diaryFoodId', ParseIntPipe) diaryFoodId: number,
    @Req() req: RequestWithUser,
  ) {
    return this.mealAnalysisService.analyzeMeal(diaryFoodId, req.user.id);
  }

  @Get(':diaryFoodId')
  @HttpCode(200)
  getAnalysis(
    @Param('diaryFoodId', ParseIntPipe) diaryFoodId: number,
    @Req() req: RequestWithUser,
  ) {
    return this.mealAnalysisService.getAnalysis(diaryFoodId, req.user.id);
  }
}
