import { Test } from '@nestjs/testing';
import { InternalServerErrorException } from '@nestjs/common';
import { MailService } from './mail.service';

jest.mock('@react-email/render', () => ({
  render: jest.fn().mockResolvedValue('<html>email</html>'),
}));

jest.mock('resend', () => ({
  Resend: jest.fn().mockImplementation(() => ({
    emails: {
      send: jest.fn().mockResolvedValue({ error: null }),
    },
  })),
}));

describe('MailService', () => {
  let service: MailService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [MailService],
    }).compile();

    service = module.get<MailService>(MailService);
    service.onModuleInit();
  });

  afterEach(() => jest.clearAllMocks());

  describe('sendPasswordReset', () => {
    it('should only log the token outside of production', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      process.env.NODE_ENV = 'development';

      await service.sendPasswordReset('test@gmail.com', 'abc123');

      expect(consoleSpy).toHaveBeenCalledWith(
        '[MailService] reset token for test@gmail.com: abc123',
      );
      consoleSpy.mockRestore();
    });

    it('should send the email in production', async () => {
      process.env.NODE_ENV = 'production';
      process.env.APP_URL = 'https://backend.com';

      const { render } = await import('@react-email/render');
      const sendMock = jest.fn().mockResolvedValue({ error: null });
      (service as any).resend = { emails: { send: sendMock } };

      await service.sendPasswordReset('test@gmail.com', 'abc123');

      expect(render).toHaveBeenCalled();
      expect(sendMock).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'test@gmail.com',
          subject: 'Réinitialisation de votre mot de passe',
          html: '<html>email</html>',
        }),
      );
    });

    it('should throw InternalServerErrorException if Resend returns an error', async () => {
      process.env.NODE_ENV = 'production';
      const sendMock = jest
        .fn()
        .mockResolvedValue({ error: { message: 'Resend error' } });
      (service as any).resend = { emails: { send: sendMock } };

      await expect(
        service.sendPasswordReset('test@gmail.com', 'abc123'),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });
});
