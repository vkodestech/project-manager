import 'server-only';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import nodemailer from 'nodemailer';

/**
 * Pengiriman email transaksional (saat ini: atur ulang kata sandi).
 *
 * - Bila SMTP_HOST diatur, email dikirim lewat SMTP (kredensial dari env).
 * - Di pengembangan tanpa SMTP, email ditulis ke file JSON di .mail-outbox
 *   (mode 0600, gitignored) agar alur reset dapat diuji tanpa penyedia email.
 * - Di produksi tanpa SMTP, pengiriman gagal (tidak menulis token ke disk).
 *
 * Token/URL reset tidak pernah dicetak ke log; pemanggil hanya mencatat
 * kegagalan pengiriman tanpa isi pesan.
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
      throw new Error('SMTP_HOST belum dikonfigurasi untuk pengiriman email di produksi.');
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
    subject: 'Atur ulang kata sandi Project Manager',
    text: [
      'Halo,',
      '',
      'Kami menerima permintaan untuk mengatur ulang kata sandi akun Project Manager Anda.',
      'Buka tautan berikut di browser untuk membuat kata sandi baru:',
      '',
      resetUrl,
      '',
      'Tautan ini berlaku 1 jam dan hanya dapat digunakan satu kali.',
      'Jika Anda tidak meminta ini, abaikan email ini; kata sandi Anda tidak berubah.',
      '',
      'Salam,',
      'Tim Project Manager',
    ].join('\n'),
    html: [
      '<p>Halo,</p>',
      '<p>Kami menerima permintaan untuk mengatur ulang kata sandi akun Project Manager Anda.</p>',
      `<p><a href="${safeUrl}">Atur ulang kata sandi</a></p>`,
      '<p>Tautan ini berlaku 1 jam dan hanya dapat digunakan satu kali. Jika Anda tidak meminta ini, abaikan email ini; kata sandi Anda tidak berubah.</p>',
      '<p>Salam,<br>Tim Project Manager</p>',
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
  MEMBER: 'Anggota',
};

export function buildTeamInvitationMessage(input: TeamInvitationMessageInput): MailMessage {
  const roleLabel = ROLE_LABEL[input.role];
  const safeUrl = escapeHtml(input.inviteUrl);
  const safeTeam = escapeHtml(input.teamName);
  const safeInviter = escapeHtml(input.inviterName);
  const expiry = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(input.expiresAt);
  const subject = `Undangan bergabung dengan ${input.teamName} di Project Manager`.replace(
    /[\r\n]+/g,
    ' ',
  );

  return {
    to: input.to,
    subject,
    text: [
      'Halo,',
      '',
      `${input.inviterName} mengundang Anda bergabung dengan tim ${input.teamName} di Project Manager sebagai ${roleLabel}.`,
      '',
      'Buka tautan berikut di browser untuk menerima undangan:',
      '',
      input.inviteUrl,
      '',
      `Undangan ini berlaku sampai ${expiry} dan hanya dapat digunakan satu kali.`,
      'Jika Anda tidak merasa diundang, abaikan email ini.',
      '',
      'Salam,',
      'Tim Project Manager',
    ].join('\n'),
    html: [
      '<p>Halo,</p>',
      `<p><strong>${safeInviter}</strong> mengundang Anda bergabung dengan tim <strong>${safeTeam}</strong> di Project Manager sebagai <strong>${roleLabel}</strong>.</p>`,
      `<p><a href="${safeUrl}">Terima undangan</a></p>`,
      `<p>Undangan ini berlaku sampai ${escapeHtml(expiry)} dan hanya dapat digunakan satu kali. Jika Anda tidak merasa diundang, abaikan email ini.</p>`,
      '<p>Salam,<br>Tim Project Manager</p>',
    ].join(''),
  };
}

export async function sendTeamInvitationEmail(
  mailer: Mailer,
  input: TeamInvitationMessageInput,
): Promise<void> {
  await mailer.send(buildTeamInvitationMessage(input));
}
