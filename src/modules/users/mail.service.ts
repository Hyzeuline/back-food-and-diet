import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { Resend } from 'resend';

@Injectable()
export class MailService {
  private resend: Resend | null = null;

  async sendPasswordReset(email: string, token: string): Promise<void> {
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[MailService] reset token for ${email}: ${token}`);
      return;
    }

    if (!this.resend) {
      this.resend = new Resend(process.env.RESEND_API_KEY);
    }

    const resetLink = `food-and-diet://auth/reset-password?token=${token}`;

    const { error } = await this.resend.emails.send({
      from: 'no-reply@foodandiet.com',
      to: email,
      subject: 'Réinitialisation de votre mot de passe',
      html: `
        <h2>Réinitialisation du mot de passe Food&Diet</h2>
        <p>Vous avez demandé à réinitialiser votre mot de passe pour vous connecter à Food&Diet.</p>
        <p>Ce lien est valable <strong>15 min</strong>.</p>
        <a href="${resetLink}" style="
          display: inline-block;
          padding: 12px 24px;
          background-color: #dfca8c;
          color: black;
          text-decoration: none;
          border-radius: 6px;
          margin: 16px 0;
        ">
          Réinitialiser mon mot de passe
        </a>
        <p>Si vous n'avez pas fait cette demande, ignorez cet email.</p>
      `,
    });
    if (error) throw new InternalServerErrorException(error.message);
  }
}
