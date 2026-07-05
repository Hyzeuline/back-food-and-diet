import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/prisma/prisma.module';
import { CloudinaryService } from './cloudinary.service';
import { DiaryFoodController } from './diaryFood.controller';
import { DiaryFoodService } from './diaryFood.service';

@Module({
  imports: [PrismaModule],
  controllers: [DiaryFoodController],
  providers: [DiaryFoodService, CloudinaryService],
})
export class DiaryFoodModule {}
