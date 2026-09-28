import * as dotenv from 'dotenv';
import { type Server } from 'http';
import { Test, TestingModule } from '@nestjs/testing';
import { HttpStatus, INestApplication } from '@nestjs/common';
import request = require('supertest');
import { I18nValidationPipe, I18nValidationExceptionFilter } from 'nestjs-i18n';
import { PrismaService } from 'src/prisma/prisma.service';
import { AppModule } from 'src/app.module';
import { CloudinaryService } from 'src/modules/diaryFood/cloudinary.service';

dotenv.config();

const mockCloudinaryService = {
  upload: jest
    .fn()
    .mockResolvedValue({ secure_url: 'https://cloudinary.com/test-photo.jpg' }),
};

describe('DiaryFood (e2e)', () => {
  let app: INestApplication;
  let httpServer: Server;
  let prisma: PrismaService;
  let token: string;
  let userId: number;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(CloudinaryService)
      .useValue(mockCloudinaryService)
      .compile();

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
    await prisma.diaryFood.deleteMany();
    await prisma.user.deleteMany();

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
    const user = await prisma.user.findUnique({
      where: { email: 'iseline@gmail.com' },
    });
    userId = user.id;
  });

  afterAll(async () => {
    await prisma.diaryFood.deleteMany();
    await prisma.user.deleteMany();
    await app.close();
  });

  beforeEach(async () => {
    await prisma.diaryFood.deleteMany();
    jest.clearAllMocks();
  });

  describe('GET /diary-food', () => {
    it('should return 401 if no token', () => {
      return request(httpServer).get('/diary-food?date=2026-06-25').expect(401);
    });

    it('should return an empty array if no meals for this date', () => {
      return request(httpServer)
        .get('/diary-food?date=2026-06-25')
        .set('Authorization', `Bearer ${token}`)
        .expect(200)
        .expect((res) => {
          expect(res.body).toEqual([]);
        });
    });

    it('should return meals for a given date', async () => {
      await prisma.diaryFood.create({
        data: {
          date: new Date('2026-06-25'),
          mealType: 'main_meal',
          description: 'Steack haché et frites',
          userId,
        },
      });

      return request(httpServer)
        .get('/diary-food?date=2026-06-25')
        .set('Authorization', `Bearer ${token}`)
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveLength(1);
          expect(res.body[0].description).toBe('Steack haché et frites');
        });
    });
  });

  describe('POST /diary-food', () => {
    it('should return 401 if no token', () => {
      return request(httpServer)
        .post('/diary-food')
        .field('date', '2026-06-25')
        .field('mealType', 'main_meal')
        .field('description', 'Steack haché et frites')
        .expect(401);
    });

    it('should create a meal with description and return 201', () => {
      return request(httpServer)
        .post('/diary-food')
        .set('Authorization', `Bearer ${token}`)
        .field('date', '2026-06-25')
        .field('mealType', 'main_meal')
        .field('description', 'Steack haché et frites')
        .field('fromMenu', 'false')
        .expect(201)
        .expect((res) => {
          expect(res.body.description).toBe('Steack haché et frites');
          expect(res.body.mealType).toBe('main_meal');
          expect(res.body.userId).toBe(userId);
        });
    });

    it('should create a meal with photo and return 201', () => {
      return request(httpServer)
        .post('/diary-food')
        .set('Authorization', `Bearer ${token}`)
        .field('date', '2026-06-25')
        .field('mealType', 'breakfast')
        .field('fromMenu', 'false')
        .attach('photos', Buffer.from('fake-image'), {
          filename: 'test.jpg',
          contentType: 'image/jpeg',
        })
        .expect(201)
        .expect((res) => {
          expect(res.body.photos[0]).toBe(
            'https://cloudinary.com/test-photo.jpg',
          );
          expect(mockCloudinaryService.upload).toHaveBeenCalledTimes(1);
        });
    });

    it('should return 400 if neither description nor photo is provided', () => {
      return request(httpServer)
        .post('/diary-food')
        .set('Authorization', `Bearer ${token}`)
        .field('date', '2026-06-25')
        .field('mealType', 'main_meal')
        .expect(400);
    });

    it('should return 400 if date format is invalid', () => {
      return request(httpServer)
        .post('/diary-food')
        .set('Authorization', `Bearer ${token}`)
        .field('date', 'not-a-date')
        .field('mealType', 'main_meal')
        .field('description', 'Salade')
        .expect(400);
    });

    it('should return 400 if mealType is invalid', () => {
      return request(httpServer)
        .post('/diary-food')
        .set('Authorization', `Bearer ${token}`)
        .field('date', '2026-06-25')
        .field('mealType', 'collation')
        .field('description', 'Salade')
        .expect(400);
    });
  });

  describe('PATCH /diary-food/:id', () => {
    let mealId: number;

    beforeEach(async () => {
      const meal = await prisma.diaryFood.create({
        data: {
          date: new Date('2026-06-25'),
          mealType: 'main_meal',
          description: 'Steack haché et frites',
          userId,
        },
      });
      mealId = meal.id;
    });

    it('should return 401 if no token', () => {
      return request(httpServer)
        .patch(`/diary-food/${mealId}`)
        .send({ description: 'Salade' })
        .expect(401);
    });

    it('should update a meal and return 200', () => {
      return request(httpServer)
        .patch(`/diary-food/${mealId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ description: 'Salade composée' })
        .expect(200)
        .expect((res) => {
          expect(res.body.description).toBe('Salade composée');
        });
    });

    it('should return 404 if meal does not exist', () => {
      return request(httpServer)
        .patch('/diary-food/999999')
        .set('Authorization', `Bearer ${token}`)
        .send({ description: 'Salade composée' })
        .expect(404);
    });

    it('should return 400 if update would remove description when no photo exists', () => {
      return request(httpServer)
        .patch(`/diary-food/${mealId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ description: '' })
        .expect(400);
    });
  });

  describe('DELETE /diary-food/:id', () => {
    let mealId: number;

    beforeEach(async () => {
      const meal = await prisma.diaryFood.create({
        data: {
          date: new Date('2026-06-25'),
          mealType: 'main_meal',
          description: 'Steack haché et frites',
          userId,
        },
      });
      mealId = meal.id;
    });

    it('should return 401 if no token', () => {
      return request(httpServer).delete(`/diary-food/${mealId}`).expect(401);
    });

    it('should delete a meal and return 204', () => {
      return request(httpServer)
        .delete(`/diary-food/${mealId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(204);
    });

    it('should return 404 if meal does not exist', () => {
      return request(httpServer)
        .delete('/diary-food/999999')
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
    });
  });

  describe('Isolation entre utilisateurs', () => {
    let otherToken: string;
    let mealId: number;

    beforeEach(async () => {
      // Création d'un second utilisateur
      await request(httpServer).post('/users/signup').send({
        email: 'other@gmail.com',
        username: 'other',
        password: 'OtherPassword74.',
        cguVersion: '1.0',
        consentHealthData: true,
      });

      const res = await request(httpServer).post('/users/login').send({
        email: 'other@gmail.com',
        password: 'OtherPassword74.',
      });
      otherToken = res.body.token;

      // Repas créé par l'utilisateur principal
      const meal = await prisma.diaryFood.create({
        data: {
          date: new Date('2026-06-25'),
          mealType: 'main_meal',
          description: 'Repas de iseline',
          userId,
        },
      });
      mealId = meal.id;
    });

    afterEach(async () => {
      await prisma.user.deleteMany({ where: { email: 'other@gmail.com' } });
    });

    it('should return 404 when another user tries to update the meal', () => {
      return request(httpServer)
        .patch(`/diary-food/${mealId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .send({ description: 'Tentative de modification' })
        .expect(404);
    });

    it('should return 404 when another user tries to delete the meal', () => {
      return request(httpServer)
        .delete(`/diary-food/${mealId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(404);
    });
  });
});
