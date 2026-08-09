import * as dotenv from 'dotenv';
import { type Server } from 'http';
import { Test, TestingModule } from '@nestjs/testing';
import { HttpStatus, INestApplication } from '@nestjs/common';
import request = require('supertest');

import { I18nValidationPipe, I18nValidationExceptionFilter } from 'nestjs-i18n';
import { PrismaService } from 'src/prisma/prisma.service';
import { AppModule } from 'src/app.module';

dotenv.config();

describe('Users (e2e)', () => {
  let app: INestApplication;
  let httpServer: Server;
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
    httpServer = app.getHttpServer() as Server;

    prisma = moduleFixture.get<PrismaService>(PrismaService);
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.user.deleteMany();
    await app.close();
  });

  describe('POST /users/signup', () => {
    it('should create a user and return 201', async () => {
      return request(httpServer)
        .post('/users/signup')
        .send({
          email: 'iseline@gmail.com',
          username: 'iseline',
          password: 'Iselinevoison74.',
          cguVersion: '1.0',
          consentHealthData: true,
        })
        .expect(201);
    });

    it('should return 400 if email is invalid', async () => {
      return request(httpServer)
        .post('/users/signup')
        .send({
          email: 'invalid-email',
          username: 'iseline',
          password: 'Iselinevoison74.',
        })
        .expect(400);
    });

    it('should return 409 if email already exists', async () => {
      return request(httpServer)
        .post('/users/signup')
        .send({
          email: 'iseline@gmail.com',
          username: 'iseline',
          password: 'Iselinevoison74.',
          cguVersion: '1.0',
          consentHealthData: true,
        })
        .expect(409);
    });
  });

  describe('POST /users/login', () => {
    it('should return a token if credentials are valid', async () => {
      return request(httpServer)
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
      return request(httpServer)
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
      const res = await request(httpServer)
        .post('/users/login')
        .send({ email: 'iseline@gmail.com', password: 'Iselinevoison74.' });
      token = res.body.token;

      const user = await prisma.user.findUnique({
        where: { email: 'iseline@gmail.com' },
      });
      userId = user.id;
    });

    it('should return 401 if no token', async () => {
      return request(httpServer)
        .put(`/users/${userId}`)
        .send({ username: 'new_username' })
        .expect(401);
    });

    it('should update user if token is valid', async () => {
      return request(httpServer)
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

    it('should return 401 if no token', async () => {
      return request(httpServer).delete(`/users/${userId}`).expect(401);
    });

    it('should delete user if token is valid', async () => {
      return request(httpServer)
        .delete(`/users/${userId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(204);
    });

    it('should return 403 if trying to delete another user', async () => {
      return request(httpServer)
        .delete('/users/999999')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
    });
  });

  describe('POST /users/forgot-password', () => {
    beforeAll(async () => {
      await prisma.user.deleteMany();
      await request(httpServer).post('/users/signup').send({
        email: 'iseline@gmail.com',
        username: 'iseline',
        password: 'Iselinevoison74.',
        cguVersion: '1.0',
        consentHealthData: true,
      });
    });

    it('should return 204 for an existing email', () => {
      return request(httpServer)
        .post('/users/forgot-password')
        .send({ email: 'iseline@gmail.com' })
        .expect(204);
    });

    it('should return 204 even if email does not exist', () => {
      return request(httpServer)
        .post('/users/forgot-password')
        .send({ email: 'unknown@gmail.com' })
        .expect(204);
    });

    it('should return 400 if email format is invalid', () => {
      return request(httpServer)
        .post('/users/forgot-password')
        .send({ email: 'not-an-email' })
        .expect(400);
    });
  });

  describe('POST /users/reset-password', () => {
    let resetToken: string;

    beforeEach(async () => {
      await prisma.user.deleteMany();
      await request(httpServer).post('/users/signup').send({
        email: 'iseline@gmail.com',
        username: 'iseline',
        password: 'Iselinevoison74.',
        cguVersion: '1.0',
        consentHealthData: true,
      });
      await request(httpServer)
        .post('/users/forgot-password')
        .send({ email: 'iseline@gmail.com' });

      const tokenRecord = await prisma.passwordResetToken.findFirst({
        where: { user: { email: 'iseline@gmail.com' }, used: false },
        orderBy: { createdAt: 'desc' },
      });
      resetToken = tokenRecord.token;
    });

    it('should return 204 and allow login with new password', async () => {
      await request(httpServer)
        .post('/users/reset-password')
        .send({ token: resetToken, newPassword: 'NewPassword123.' })
        .expect(204);

      return request(httpServer)
        .post('/users/login')
        .send({ email: 'iseline@gmail.com', password: 'NewPassword123.' })
        .expect(201);
    });

    it('should return 401 with old password after reset', async () => {
      await request(httpServer)
        .post('/users/reset-password')
        .send({ token: resetToken, newPassword: 'NewPassword123.' })
        .expect(204);

      return request(httpServer)
        .post('/users/login')
        .send({ email: 'iseline@gmail.com', password: 'Iselinevoison74.' })
        .expect(401);
    });

    it('should return 400 if token is invalid', () => {
      return request(httpServer)
        .post('/users/reset-password')
        .send({ token: 'invalid-token', newPassword: 'NewPassword123.' })
        .expect(400);
    });

    it('should return 400 if token is already used', async () => {
      await request(httpServer)
        .post('/users/reset-password')
        .send({ token: resetToken, newPassword: 'NewPassword123.' })
        .expect(204);

      return request(httpServer)
        .post('/users/reset-password')
        .send({ token: resetToken, newPassword: 'AnotherPass123.' })
        .expect(400);
    });

    it('should return 400 if new password is too short', () => {
      return request(httpServer)
        .post('/users/reset-password')
        .send({ token: resetToken, newPassword: 'short' })
        .expect(400);
    });
  });
});
