import { Resend } from 'resend';

let _resend: Resend | null = null;

function getResend(): Resend {
  if (!_resend) {
    _resend = new Resend(process.env.RESEND_API_KEY);
  }
  return _resend;
}

const FROM = () => process.env.RESEND_FROM_EMAIL ?? 'onboarding@resend.dev';

export async function sendPasswordResetEmail(to: string, resetUrl: string): Promise<void> {
  await getResend().emails.send({
    from: FROM(),
    to,
    subject: 'Reset your CrewList password',
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px">
        <h2 style="color:#1a1412;margin:0 0 16px">Reset your password</h2>
        <p style="color:#555;margin:0 0 24px">
          Click the button below to set a new password. This link expires in 1 hour.
        </p>
        <a
          href="${resetUrl}"
          style="display:inline-block;padding:12px 24px;background:#c9a227;color:#1a1412;border-radius:8px;text-decoration:none;font-weight:600;font-family:sans-serif"
        >
          Reset Password
        </a>
        <p style="color:#888;font-size:12px;margin:24px 0 0">
          If you didn't request this, you can safely ignore this email.
        </p>
      </div>
    `,
  });
}
