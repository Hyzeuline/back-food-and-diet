import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/prisma/prisma.module';
import { MealAnalysisController } from './iaAnalyse.controller';
import { MealAnalysisService } from './iaAnalyse.service';

@Module({
  imports: [PrismaModule],
  controllers: [MealAnalysisController],
  providers: [MealAnalysisService],
})
export class MealAnalysisModule {}
