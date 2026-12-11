import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

export interface EmailDeliveryResult {
  delivered: boolean;
  mode: 'smtp' | 'unconfigured';
  reason?: string;
}

export interface PasswordResetEmailParams {
  to: string;
  recipientName: string;
  resetUrl: string;
  expiresInMinutes: number;
}

export interface AccountSetupEmailParams {
  to: string;
  recipientName: string;
  setupUrl: string;
  expiresInMinutes: number;
}

export interface EmailService {
  sendPasswordResetEmail(params: PasswordResetEmailParams): Promise<EmailDeliveryResult>;
  sendAccountSetupEmail(params: AccountSetupEmailParams): Promise<EmailDeliveryResult>;
}

export function createEmailService(): EmailService {
  if (env.SMTP_HOST && env.SMTP_FROM) {
    const transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      ...(env.SMTP_USER && env.SMTP_PASS
        ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } }
        : {}),
    });

    const from = env.SMTP_FROM;

    return {
      async sendPasswordResetEmail(params) {
        await transporter.sendMail({
          from,
          to: params.to,
          subject: 'BIT Event Hub — Password Reset Request',
          text: [
            `Hello ${params.recipientName},`,
            '',
            'We received a request to reset your BIT Event Hub password.',
            `Open the link below within ${params.expiresInMinutes} minutes to set a new password:`,
            params.resetUrl,
            '',
            'If you did not request this change, you can safely ignore this email.',
          ].join('\n'),
        });
        return { delivered: true, mode: 'smtp' };
      },

      async sendAccountSetupEmail(params) {
        await transporter.sendMail({
          from,
          to: params.to,
          subject: 'BIT Event Hub — Complete Your Account Setup',
          text: [
            `Hello ${params.recipientName},`,
            '',
            'An administrator created your BIT Event Hub account.',
            `Set your password within ${params.expiresInMinutes} minutes using the link below:`,
            params.setupUrl,
          ].join('\n'),
        });
        return { delivered: true, mode: 'smtp' };
      },
    };
  }

  return {
    async sendPasswordResetEmail(_params) {
      if (env.NODE_ENV !== 'test') {
        console.info('[Email] SMTP not configured; skipped delivery for template=password-reset');
      }
      return {
        delivered: false,
        mode: 'unconfigured',
        reason: 'SMTP_HOST / SMTP_FROM are not configured in this environment.',
      };
    },

    async sendAccountSetupEmail(_params) {
      if (env.NODE_ENV !== 'test') {
        console.info('[Email] SMTP not configured; skipped delivery for template=account-setup');
      }
      return {
        delivered: false,
        mode: 'unconfigured',
        reason: 'SMTP_HOST / SMTP_FROM are not configured in this environment.',
      };
    },
  };
}
