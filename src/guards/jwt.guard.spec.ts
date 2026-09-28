import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { JwtGuard } from './jwt.guard';

describe('JwtGuard (integration)', () => {
  let guard: JwtGuard;
  let jwtService: JwtService;

  beforeEach(() => {
    jwtService = new JwtService({ secret: 'test-secret' });
    guard = new JwtGuard(jwtService);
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

  it('should allow request with a valid token and attach user to request', () => {
    const token = jwtService.sign({
      id: 1,
      email: 'iseline@gmail.com',
      username: 'iseline',
    });
    const ctx = mockContext(token);

    const result = guard.canActivate(ctx);

    expect(result).toBe(true);
    const request = ctx.switchToHttp().getRequest();
    expect(request.user).toMatchObject({ id: 1, email: 'iseline@gmail.com' });
  });

  it('should throw UnauthorizedException if no token', () => {
    const ctx = mockContext();
    expect(() => guard.canActivate(ctx)).toThrow(UnauthorizedException);
  });

  it('should throw UnauthorizedException if token is malformed', () => {
    const ctx = mockContext('not.a.valid.token');
    expect(() => guard.canActivate(ctx)).toThrow(UnauthorizedException);
  });

  it('should throw UnauthorizedException if token is signed with wrong secret', () => {
    const wrongJwt = new JwtService({ secret: 'wrong-secret' });
    const token = wrongJwt.sign({ id: 1 });
    const ctx = mockContext(token);
    expect(() => guard.canActivate(ctx)).toThrow(UnauthorizedException);
  });
});
