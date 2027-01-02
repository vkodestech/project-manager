import 'server-only';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import nodemailer from 'nodemailer';

/**
 * Transactional email delivery (currently: password reset).
 *
 * - When SMTP_HOST is set, email is sent via SMTP (credentials from env).
 * - In development without SMTP, email is written to a JSON file in .mail-outbox
 *   (mode 0600, gitignored) so the reset flow can be tested without an email provider.
 * - In production without SMTP, sending fails (does not write the token to disk).
 *
 * Reset tokens/URLs are never printed to logs; the caller only logs send
 * failures without the message body.
 */

export interface MailMessage {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
  readonly html: string;
}

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

function fromAddress(): string {
  return process.env.MAIL_FROM || 'Project Manager <no-reply@localhost>';
}

function createSmtpMailer(): Mailer {
  const port = Number(process.env.SMTP_PORT || '587');
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number.isFinite(port) ? port : 587,
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || '' }
      : undefined,
  });
  return {
    async send(message) {
      await transport.sendMail({
        from: fromAddress(),
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
      });
    },
  };
}

function createOutboxMailer(): Mailer {
  const dir = process.env.MAIL_OUTBOX_DIR || path.join(process.cwd(), '.mail-outbox');
  return {
    async send(message) {
      await mkdir(dir, { recursive: true, mode: 0o700 });
      const file = path.join(dir, `${Date.now()}-${randomUUID()}.json`);
      const payload = JSON.stringify(
        { createdAt: new Date().toISOString(), from: fromAddress(), ...message },
        null,
        2,
      );
      await writeFile(file, payload, { encoding: 'utf8', mode: 0o600 });
    },
  };
}

function createDisabledMailer(): Mailer {
  return {
    async send() {
      throw new Error('SMTP_HOST is not configured for email delivery in production.');
    },
  };
}

let cachedMailer: Mailer | null = null;

export function getMailer(): Mailer {
  if (cachedMailer) return cachedMailer;
  if (process.env.SMTP_HOST) {
    cachedMailer = createSmtpMailer();
  } else if (process.env.NODE_ENV === 'production') {
    cachedMailer = createDisabledMailer();
  } else {
    cachedMailer = createOutboxMailer();
  }
  return cachedMailer;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function buildPasswordResetMessage(to: string, resetUrl: string): MailMessage {
  const safeUrl = escapeHtml(resetUrl);
  return {
    to,
    subject: 'Reset your Project Manager password',
    text: [
      'Hello,',
      '',
      'We received a request to reset the password for your Project Manager account.',
      'Open the following link in your browser to create a new password:',
      '',
      resetUrl,
      '',
      'This link is valid for 1 hour and can only be used once.',
      'If you did not request this, ignore this email; your password will not change.',
      '',
      'Regards,',
      'Project Manager Team',
    ].join('\n'),
    html: [
      '<p>Hello,</p>',
      '<p>We received a request to reset the password for your Project Manager account.</p>',
      `<p><a href="${safeUrl}">Reset password</a></p>`,
      '<p>This link is valid for 1 hour and can only be used once. If you did not request this, ignore this email; your password will not change.</p>',
      '<p>Regards,<br>Project Manager Team</p>',
    ].join(''),
  };
}

export async function sendPasswordResetEmail(
  mailer: Mailer,
  to: string,
  resetUrl: string,
): Promise<void> {
  await mailer.send(buildPasswordResetMessage(to, resetUrl));
}

export interface TeamInvitationMessageInput {
  readonly to: string;
  readonly teamName: string;
  readonly inviterName: string;
  readonly role: 'ADMIN' | 'MEMBER';
  readonly inviteUrl: string;
  readonly expiresAt: Date;
}

const ROLE_LABEL: Record<'ADMIN' | 'MEMBER', string> = {
  ADMIN: 'Admin',
  MEMBER: 'Member',
};

export function buildTeamInvitationMessage(input: TeamInvitationMessageInput): MailMessage {
  const roleLabel = ROLE_LABEL[input.role];
  const safeUrl = escapeHtml(input.inviteUrl);
  const safeTeam = escapeHtml(input.teamName);
  const safeInviter = escapeHtml(input.inviterName);
  const expiry = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(input.expiresAt);
  const subject = `Invitation to join ${input.teamName} on Project Manager`.replace(
    /[\r\n]+/g,
    ' ',
  );

  return {
    to: input.to,
    subject,
    text: [
      'Hello,',
      '',
      `${input.inviterName} invited you to join the ${input.teamName} team on Project Manager as ${roleLabel}.`,
      '',
      'Open the following link in your browser to accept the invitation:',
      '',
      input.inviteUrl,
      '',
      `This invitation is valid until ${expiry} and can only be used once.`,
      'If you were not expecting this invitation, ignore this email.',
      '',
      'Regards,',
      'Project Manager Team',
    ].join('\n'),
    html: [
      '<p>Hello,</p>',
      `<p><strong>${safeInviter}</strong> invited you to join the <strong>${safeTeam}</strong> team on Project Manager as <strong>${roleLabel}</strong>.</p>`,
      `<p><a href="${safeUrl}">Accept invitation</a></p>`,
      `<p>This invitation is valid until ${escapeHtml(expiry)} and can only be used once. If you were not expecting this invitation, ignore this email.</p>`,
      '<p>Regards,<br>Project Manager Team</p>',
    ].join(''),
  };
}

export async function sendTeamInvitationEmail(
  mailer: Mailer,
  input: TeamInvitationMessageInput,
): Promise<void> {
  await mailer.send(buildTeamInvitationMessage(input));
}
