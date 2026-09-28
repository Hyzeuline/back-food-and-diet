import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from 'src/prisma/prisma.service';
import { JwtGuard } from './jwt.guard';

describe('JwtGuard (integration)', () => {
  let guard: JwtGuard;
  let jwtService: JwtService;
  let prismaService: Partial<PrismaService>;

  beforeEach(() => {
    jwtService = new JwtService({ secret: 'test-secret' });
    prismaService = {
      user: {
        findUnique: jest.fn().mockResolvedValue({ id: 1 }),
      } as any,
    };
    guard = new JwtGuard(jwtService, prismaService as PrismaService);
  });

  const mockContext = (token?: string): ExecutionContext => {
    const req: any = {
      headers: token ? { authorization: `Bearer ${token}` } : {},
      user: undefined,
    };
    return {
      switchToHttp: () => ({ getRequest: () => req }),
    } as unknown as ExecutionContext;
  };

  it('should allow request with a valid token and attach user to request', async () => {
    const token = jwtService.sign({
      id: 1,
      email: 'iseline@gmail.com',
      username: 'iseline',
    });
    const ctx = mockContext(token);

    const result = await guard.canActivate(ctx);

    expect(result).toBe(true);
    const request = ctx.switchToHttp().getRequest();
    expect(request.user).toMatchObject({ id: 1, email: 'iseline@gmail.com' });
  });

  it('should throw UnauthorizedException if no token', async () => {
    const ctx = mockContext();
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('should throw UnauthorizedException if token is malformed', async () => {
    const ctx = mockContext('not.a.valid.token');
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('should throw UnauthorizedException if token is signed with wrong secret', async () => {
    const wrongJwt = new JwtService({ secret: 'wrong-secret' });
    const token = wrongJwt.sign({ id: 1 });
    const ctx = mockContext(token);
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('should throw UnauthorizedException if user does not exist in DB', async () => {
    (prismaService.user as any).findUnique.mockResolvedValue(null);
    const token = jwtService.sign({
      id: 999,
      email: 'ghost@gmail.com',
      username: 'ghost',
    });
    const ctx = mockContext(token);
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });
});
