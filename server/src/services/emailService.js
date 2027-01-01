import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function createEmailService(config = env) {
  const isAppPasswordHost = /(^|\.)(gmail\.com|mail\.yahoo\.com)$/i.test(config.SMTP_HOST || '');
  const isSmtpConfigured = Boolean(
    config.SMTP_HOST && (!isAppPasswordHost || (config.SMTP_USER && config.SMTP_PASS))
  );
  let transporter = null;

  function getTransporter() {
    if (!transporter) {
      const options = {
        host: config.SMTP_HOST,
        port: config.SMTP_PORT,
        secure: config.SMTP_SECURE,
      };
      if (config.SMTP_USER && config.SMTP_PASS) {
        options.auth = {
          user: config.SMTP_USER,
          pass: isAppPasswordHost
            ? config.SMTP_PASS.replace(/\s+/g, '')
            : config.SMTP_PASS,
        };
      }
      transporter = nodemailer.createTransport(options);
    }
    return transporter;
  }

  return {
    isSmtpConfigured,

    async verifyConnection() {
      if (!isSmtpConfigured) return { ok: false, reason: 'not_configured' };
      await getTransporter().verify();
      return { ok: true, host: config.SMTP_HOST };
    },

    async sendPasswordResetOtp({ to, username, otp, expiresMinutes }) {
      const subject = 'ChessDB Password Reset Code';
      const safeUser = escapeHtml(username);
      const safeOtp = escapeHtml(otp);
      const safeMinutes = escapeHtml(expiresMinutes);

      const text = [
        `Hi ${username},`,
        '',
        'We received a request to reset your ChessDB password.',
        `Your 6-digit verification code is: ${otp}`,
        '',
        `This code expires in ${expiresMinutes} minutes.`,
        'If you did not request this, you can safely ignore this email.',
      ].join('\n');

      const html = `
        <div style="font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; background: #262421; color: #f3f1ed; padding: 24px; border-radius: 10px; border: 1px solid #44423e;">
          <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 16px;">
            <span style="display: inline-block; width: 28px; height: 28px; line-height: 28px; text-align: center; border-radius: 6px; background: #81b64c; color: #10160a; font-weight: 900;">C</span>
            <strong style="font-size: 18px;">ChessDB</strong>
          </div>
          <h2 style="margin: 0 0 12px; font-size: 20px;">Reset your password</h2>
          <p style="margin: 0 0 16px; color: #bab6ad;">Hi ${safeUser}, use the verification code below to reset your password:</p>
          <div style="background: #1e1d1b; border: 1px solid #44423e; border-radius: 8px; padding: 16px; text-align: center; font-size: 32px; font-weight: 800; letter-spacing: 0.25em; color: #81b64c; margin-bottom: 16px;">
            ${safeOtp}
          </div>
          <p style="margin: 0 0 8px; font-size: 14px; color: #bab6ad;">This code expires in ${safeMinutes} minutes.</p>
          <p style="margin: 0; font-size: 13px; color: #8a867e;">If you didn't request a password reset, you can safely ignore this email.</p>
        </div>
      `;

      if (!isSmtpConfigured) {
        if (config.NODE_ENV !== 'production' && config.NODE_ENV !== 'test') {
          console.log(`[DEV EMAIL] Password reset OTP for ${to} (${username}): ${otp} (expires in ${expiresMinutes}m)`);
        } else if (config.NODE_ENV === 'production') {
          throw new Error('SMTP is not configured in production environment.');
        }
        return { delivered: false, devFallback: true };
      }

      await getTransporter().sendMail({
        from: config.SMTP_FROM,
        to,
        subject,
        text,
        html,
      });

      return { delivered: true, devFallback: false };
    },
  };
}
