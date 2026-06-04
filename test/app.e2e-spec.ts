import * as dotenv from 'dotenv';
import { Test, TestingModule } from '@nestjs/testing';
import { HttpStatus, INestApplication } from '@nestjs/common';
import request = require('supertest');

import { I18nValidationPipe, I18nValidationExceptionFilter } from 'nestjs-i18n';
import { PrismaService } from 'src/prisma/prisma.service';
import { AppModule } from 'src/app.module';

dotenv.config();

describe('Users (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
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

    prisma = moduleFixture.get<PrismaService>(PrismaService);
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.user.deleteMany();
    await app.close();
  });

  describe('POST /users/signup', () => {
    it('should create a user and return 201', async () => {
      return request(app.getHttpServer())
        .post('/users/signup')
        .send({
          email: 'iseline@gmail.com',
          username: 'iseline',
          password: 'Iselinevoison74.',
        })
        .expect(201);
    });

    it('should return 400 if email is invalid', async () => {
      return request(app.getHttpServer())
        .post('/users/signup')
        .send({
          email: 'invalid-email',
          username: 'iseline',
          password: 'Iselinevoison74.',
        })
        .expect(400);
    });

    it('should return 409 if email already exists', async () => {
      return request(app.getHttpServer())
        .post('/users/signup')
        .send({
          email: 'iseline@gmail.com',
          username: 'iseline',
          password: 'Iselinevoison74.',
        })
        .expect(409);
    });
  });

  describe('POST /users/login', () => {
    it('should return a token if credentials are valid', async () => {
      return request(app.getHttpServer())
        .post('/users/login')
        .send({
          email: 'iseline@gmail.com',
          password: 'Iselinevoison74.',
        })
        .expect(201)
        .expect((res) => {
          expect(res.body.token).toBeDefined();
          expect(typeof res.body.token).toBe('string');
        });
    });

    it('should return 401 if password is wrong', async () => {
      return request(app.getHttpServer())
        .post('/users/login')
        .send({
          email: 'iseline@gmail.com',
          password: 'wrongpassword',
        })
        .expect(401);
    });
  });

  describe('PUT /users/:id', () => {
    let token: string;
    let userId: number;

    beforeEach(async () => {
      const res = await request(app.getHttpServer())
        .post('/users/login')
        .send({ email: 'iseline@gmail.com', password: 'Iselinevoison74.' });
      token = res.body.token;

      const user = await prisma.user.findUnique({
        where: { email: 'iseline@gmail.com' },
      });
      userId = user.id;
    });

    it('should return 401 if no token', async () => {
      return request(app.getHttpServer())
        .put(`/users/${userId}`)
        .send({ username: 'new_username' })
        .expect(401);
    });

    it('should update user if token is valid', async () => {
      return request(app.getHttpServer())
        .put(`/users/${userId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ username: 'new_username' })
        .expect(200);
    });
  });

  describe('DELETE /users/:id', () => {
    let token: string;
    let userId: number;

    beforeEach(async () => {
      await prisma.user.deleteMany();

      await request(app.getHttpServer()).post('/users/signup').send({
        email: 'iseline@gmail.com',
        username: 'iseline',
        password: 'Iselinevoison74.',
      });
      const res = await request(app.getHttpServer()).post('/users/login').send({
        email: 'iseline@gmail.com',
        password: 'Iselinevoison74.',
      });

      token = res.body.token;

      const user = await prisma.user.findUnique({
        where: { email: 'iseline@gmail.com' },
      });
      userId = user.id;
    });

    it('should return 401 if no token', async () => {
      return request(app.getHttpServer())
        .delete(`/users/${userId}`)
        .expect(401);
    });

    it('should delete user if token is valid', async () => {
      return request(app.getHttpServer())
        .delete(`/users/${userId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(204);
    });

    it('should return 404 if user does not exist', async () => {
      return request(app.getHttpServer())
        .delete('/users/999999')
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
    });
  });
});
