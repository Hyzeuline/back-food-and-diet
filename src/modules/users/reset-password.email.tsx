import * as React from 'react';
import {
  Body,
  Button,
  Container,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Text,
} from '@react-email/components';

interface ResetPasswordEmailProps {
  resetLink: string;
  logoSrc: string;
}

export function ResetPasswordEmail({ resetLink, logoSrc }: ResetPasswordEmailProps) {
  return (
    <Html lang="fr">
      <Preview>Réinitialisation de votre mot de passe Food&Diet</Preview>
      <Body style={{ margin: 0, padding: 0, backgroundColor: '#FCF7EF', fontFamily: '-apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif' }}>
        <Container style={{ maxWidth: '520px', margin: '40px auto', padding: '0 16px' }}>

          <Section style={{ backgroundColor: '#5A3A87', borderRadius: '16px 16px 0 0', padding: '28px 32px 24px', textAlign: 'center' }}>
            {logoSrc && (
              <Img src={logoSrc} width={72} height={72} alt="Food & Diet" style={{ borderRadius: '16px', display: 'block', margin: '0 auto' }} />
            )}
            <Text style={{ margin: '12px 0 0', fontSize: '22px', fontWeight: 700, color: '#FFFFFF', letterSpacing: '-0.3px' }}>
              Food &amp; Diet
            </Text>
          </Section>

          <Section style={{ backgroundColor: '#FFFFFF', border: '2px solid #EEEAE1', borderTop: 'none', borderRadius: '0 0 16px 16px', padding: '36px 40px 32px' }}>
            <Text style={{ margin: '0 0 8px', fontSize: '20px', fontWeight: 700, color: '#000000', textAlign: 'center' }}>
              Réinitialisation du mot de passe
            </Text>
            <Text style={{ margin: '0 0 28px', fontSize: '15px', color: '#3D3D3D', textAlign: 'center', lineHeight: '1.6' }}>
              Vous avez demandé à réinitialiser votre mot de passe.
              Cliquez sur le bouton ci-dessous pour en choisir un nouveau.
            </Text>

            <Button
              href={resetLink}
              style={{ display: 'block', backgroundColor: '#1E7245', color: '#FFFFFF', textDecoration: 'none', fontSize: '16px', fontWeight: 700, padding: '16px 36px', borderRadius: '50px', textAlign: 'center', margin: '0 auto 28px' }}
            >
              Réinitialiser mon mot de passe
            </Button>

            <Section style={{ backgroundColor: '#FBF0D2', borderRadius: '10px', padding: '14px 18px', marginBottom: '28px' }}>
              <Text style={{ margin: 0, fontSize: '13px', color: '#C9920E', fontWeight: 600, textAlign: 'center' }}>
                ⏰ Ce lien est valable <strong>15 minutes</strong>.
              </Text>
            </Section>

            <Hr style={{ border: 'none', borderTop: '1px solid #EEEAE1', margin: '0 0 24px' }} />

            <Text style={{ margin: '0 0 4px', fontSize: '13px', color: '#3D3D3D', textAlign: 'center' }}>
              Le bouton ne fonctionne pas ?
            </Text>
            <Link href={resetLink} style={{ color: '#5A3A87', fontWeight: 600, fontSize: '13px', wordBreak: 'break-all', display: 'block', textAlign: 'center' }}>
              {resetLink}
            </Link>
          </Section>

          <Section style={{ padding: '20px 0 8px', textAlign: 'center' }}>
            <Text style={{ margin: '0 0 4px', fontSize: '12px', color: '#8A8478' }}>
              Si vous n&apos;avez pas fait cette demande, ignorez cet email.
            </Text>
            <Text style={{ margin: 0, fontSize: '12px', color: '#8A8478' }}>
              &copy; {new Date().getFullYear()} Food &amp; Diet — Tous droits réservés
            </Text>
          </Section>

        </Container>
      </Body>
    </Html>
  );
}
