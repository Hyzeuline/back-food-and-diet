import * as dotenv from 'dotenv';
import { type Server } from 'http';
import { Test, TestingModule } from '@nestjs/testing';
import { HttpStatus, INestApplication } from '@nestjs/common';
import request = require('supertest');
import { I18nValidationPipe, I18nValidationExceptionFilter } from 'nestjs-i18n';
import { PrismaService } from 'src/prisma/prisma.service';
import { AppModule } from 'src/app.module';
import { dishes } from 'src/prisma/data/dishes';

dotenv.config();

describe('Menus (e2e)', () => {
  let app: INestApplication;
  let httpServer: Server;
  let prisma: PrismaService;
  let token: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    app.useGlobalPipes(
      new I18nValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY,
      }),
    );
    app.useGlobalFilters(
      new I18nValidationExceptionFilter({ detailedErrors: false }),
    );

    await app.init();
    httpServer = app.getHttpServer() as Server;

    prisma = moduleFixture.get<PrismaService>(PrismaService);
    await prisma.user.deleteMany();
    await prisma.dish.deleteMany();
    await prisma.dish.createMany({ data: dishes });

    await request(httpServer).post('/users/signup').send({
      email: 'iseline@gmail.com',
      username: 'iseline',
      password: 'Iselinevoison74.',
      cguVersion: '1.0',
      consentHealthData: true,
    });

    const res = await request(httpServer).post('/users/login').send({
      email: 'iseline@gmail.com',
      password: 'Iselinevoison74.',
    });

    token = res.body.token;
  });

  afterAll(async () => {
    await prisma.user.deleteMany();
    await prisma.dish.deleteMany();
    await app.close();
  });

  describe('GET /menus/generate', () => {
    it('should return 401 if no token', () => {
      return request(httpServer).get('/menus/generate').expect(401);
    });

    it('should return 200 with a 7-day menu', () => {
      return request(httpServer)
        .get('/menus/generate')
        .set('Authorization', `Bearer ${token}`)
        .expect(200)
        .expect((res) => {
          expect(Array.isArray(res.body)).toBe(true);
          expect(res.body).toHaveLength(7);
        });
    });

    it('each day should have the correct structure', () => {
      return request(httpServer)
        .get('/menus/generate')
        .set('Authorization', `Bearer ${token}`)
        .expect(200)
        .expect((res) => {
          res.body.forEach((day: any, index: number) => {
            expect(day.day).toBe(index);

            expect(day.breakfast).toBeDefined();
            expect(day.breakfast.meal).toBeDefined();
            expect(day.breakfast.meal.titleFr).toBeDefined();
            expect(day.breakfast.fruit).toBeDefined();

            expect(day.lunch).toBeDefined();
            expect(day.lunch.maindish).toBeDefined();
            expect(day.lunch.maindish.titleFr).toBeDefined();

            expect(day.dinner).toBeDefined();
            expect(day.dinner.maindish).toBeDefined();
            expect(day.dinner.maindish.titleFr).toBeDefined();
          });
        });
    });

    it('should generate a menu for a vegetarian user', async () => {
      await prisma.user.update({
        where: { email: 'iseline@gmail.com' },
        data: { diet: 'vegetarian' },
      });

      const res = await request(httpServer)
        .get('/menus/generate')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.body).toHaveLength(7);

      await prisma.user.update({
        where: { email: 'iseline@gmail.com' },
        data: { diet: 'omnivore' },
      });
    });
  });
});
