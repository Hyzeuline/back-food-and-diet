import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtGuard } from 'src/guards/jwt.guard';
import { MealAnalysisService } from './iaAnalyse.service';

@Controller('meal-analysis')
@UseGuards(JwtGuard)
export class MealAnalysisController {
  constructor(private readonly mealAnalysisService: MealAnalysisService) {}

  @Post(':diaryFoodId')
  @HttpCode(201)
  analyzeMeal(@Param('diaryFoodId', ParseIntPipe) diaryFoodId: number) {
    return this.mealAnalysisService.analyzeMeal(diaryFoodId);
  }

  @Get(':diaryFoodId')
  @HttpCode(200)
  getAnalysis(@Param('diaryFoodId', ParseIntPipe) diaryFoodId: number) {
    return this.mealAnalysisService.getAnalysis(diaryFoodId);
  }
}
