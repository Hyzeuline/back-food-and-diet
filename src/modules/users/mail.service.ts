import * as React from 'react';
import {
  Injectable,
  InternalServerErrorException,
  OnModuleInit,
} from '@nestjs/common';
import { render } from '@react-email/render';
import { Resend } from 'resend';
import { ResetPasswordEmail } from './reset-password.email';

const LOGO_URL =
  'https://res.cloudinary.com/dn0tyxukd/image/upload/v1791752857/logo_hhsxss.png';

@Injectable()
export class MailService implements OnModuleInit {
  private resend: Resend;

  onModuleInit() {
    if (process.env.RESEND_API_KEY) {
      this.resend = new Resend(process.env.RESEND_API_KEY);
    }
  }

  async sendPasswordReset(email: string, token: string): Promise<void> {
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[MailService] reset token for ${email}: ${token}`);
      return;
    }

    const appUrl = process.env.APP_URL ?? 'http://localhost:3000';
    const resetLink = `${appUrl}/reset?token=${token}`;

    const html = await render(
      React.createElement(ResetPasswordEmail, { resetLink, logoSrc: LOGO_URL }),
    );

    const { error } = await this.resend.emails.send({
      from: 'no-reply@foodandiet.com',
      to: email,
      subject: 'Réinitialisation de votre mot de passe',
      html,
    });
    if (error) throw new InternalServerErrorException(error.message);
  }
}
