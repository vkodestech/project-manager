/**
 * Aturan autentikasi (murni, tanpa I/O).
 *
 * - Email dinormalkan lewat normalizeEmail (trim + lowercase).
 * - Kata sandi minimal 8 karakter; pesan galat menyebut batas minimum.
 * - Sesi berlaku SESSION_TTL_DAYS hari; token reset berlaku 1 jam dan sekali pakai.
 * - Batas rate limit mengikuti PRD F1/F2.
 */

import { createHash } from 'node:crypto';
import { EMAIL_MAX_LENGTH, InvalidEmailError, normalizeEmail } from './invitations';

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const NAME_MAX_LENGTH = 120;

export const SESSION_TTL_DAYS = 7;
export const SESSION_TTL_MS = SESSION_TTL_DAYS * 24 * 60 * 60 * 1000;

export const RESET_TOKEN_TTL_MINUTES = 60;
export const RESET_TOKEN_TTL_MS = RESET_TOKEN_TTL_MINUTES * 60 * 1000;

export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_FAILURE_WINDOW_MS = 15 * 60 * 1000;

export const REGISTER_MAX_ATTEMPTS = 10;
export const REGISTER_WINDOW_MS = 60 * 60 * 1000;

export const RESET_MAX_ATTEMPTS = 3;
export const RESET_WINDOW_MS = 60 * 60 * 1000;

/** Token sesi = 32 byte acak dalam base64url (43 karakter). */
const SESSION_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
/** Token reset dikirim lewat tautan; terima base64url 32–64 byte. */
const RESET_TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;

export { EMAIL_MAX_LENGTH };

export type AuthField = 'name' | 'email' | 'password' | 'token';

export interface FieldErrors {
  [field: string]: string;
}

export type ValidationResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly fields: FieldErrors };

export class AuthValidationError extends Error {
  readonly code = 'AUTH_VALIDATION' as const;
  readonly field: AuthField;

  constructor(field: AuthField, message: string) {
    super(message);
    this.name = 'AuthValidationError';
    this.field = field;
  }
}

export function validateName(raw: unknown): string {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    throw new AuthValidationError('name', 'Nama wajib diisi.');
  }
  const name = raw.trim();
  if (name.length > NAME_MAX_LENGTH) {
    throw new AuthValidationError('name', `Nama maksimal ${NAME_MAX_LENGTH} karakter.`);
  }
  return name;
}

export function validateEmail(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new AuthValidationError('email', 'Format email tidak valid.');
  }
  try {
    return normalizeEmail(raw);
  } catch (error) {
    if (error instanceof InvalidEmailError) {
      throw new AuthValidationError('email', 'Format email tidak valid.');
    }
    throw error;
  }
}

export function validatePassword(raw: unknown): string {
  if (typeof raw !== 'string' || raw.length < PASSWORD_MIN_LENGTH) {
    throw new AuthValidationError(
      'password',
      `Kata sandi minimal ${PASSWORD_MIN_LENGTH} karakter.`,
    );
  }
  if (raw.length > PASSWORD_MAX_LENGTH) {
    throw new AuthValidationError(
      'password',
      `Kata sandi maksimal ${PASSWORD_MAX_LENGTH} karakter.`,
    );
  }
  return raw;
}

export function isValidSessionTokenFormat(value: string): boolean {
  return SESSION_TOKEN_PATTERN.test(value);
}

export function isValidResetTokenFormat(value: string): boolean {
  return RESET_TOKEN_PATTERN.test(value);
}

export interface RegisterInput {
  readonly name: string;
  readonly email: string;
  readonly password: string;
}

export function validateRegistration(input: Record<string, unknown>): ValidationResult<RegisterInput> {
  const fields: FieldErrors = {};
  let name = '';
  let email = '';
  let password = '';

  try {
    name = validateName(input.name);
  } catch (error) {
    if (error instanceof AuthValidationError) fields.name = error.message;
    else throw error;
  }
  try {
    email = validateEmail(input.email);
  } catch (error) {
    if (error instanceof AuthValidationError) fields.email = error.message;
    else throw error;
  }
  try {
    password = validatePassword(input.password);
  } catch (error) {
    if (error instanceof AuthValidationError) fields.password = error.message;
    else throw error;
  }

  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value: { name, email, password } };
}

export interface LoginInput {
  readonly email: string;
  readonly password: string;
}

export function validateLogin(input: Record<string, unknown>): ValidationResult<LoginInput> {
  const fields: FieldErrors = {};
  let email = '';
  let password = '';

  try {
    email = validateEmail(input.email);
  } catch (error) {
    if (error instanceof AuthValidationError) fields.email = error.message;
    else throw error;
  }
  if (typeof input.password !== 'string' || input.password.length === 0) {
    fields.password = 'Kata sandi wajib diisi.';
  } else if (input.password.length > PASSWORD_MAX_LENGTH) {
    fields.password = `Kata sandi maksimal ${PASSWORD_MAX_LENGTH} karakter.`;
  } else {
    password = input.password;
  }

  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value: { email, password } };
}

export interface ResetPasswordInput {
  readonly token: string;
  readonly password: string;
}

export function validateResetPassword(
  input: Record<string, unknown>,
): ValidationResult<ResetPasswordInput> {
  const fields: FieldErrors = {};
  let token = '';
  let password = '';

  if (typeof input.token !== 'string' || !isValidResetTokenFormat(input.token)) {
    fields.token = 'Tautan atur ulang kata sandi tidak valid atau sudah kedaluwarsa.';
  } else {
    token = input.token;
  }
  try {
    password = validatePassword(input.password);
  } catch (error) {
    if (error instanceof AuthValidationError) fields.password = error.message;
    else throw error;
  }

  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value: { token, password } };
}

export function createSessionExpiry(now: Date): Date {
  return new Date(now.getTime() + SESSION_TTL_MS);
}

export function createPasswordResetExpiry(now: Date): Date {
  return new Date(now.getTime() + RESET_TOKEN_TTL_MS);
}

/**
 * Normalisasi login/daftar: email dinormalkan, tetapi bila format salah
 * tetap kembalikan string kosong alih-alih melempar agar pemanggil (login)
 * dapat membalas dengan pesan kredensial generik tanpa membocorkan validasi.
 */
export function normalizeLoginEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  try {
    return validateEmail(raw);
  } catch {
    return null;
  }
}

export function isSessionActive(
  session: { readonly revokedAt: Date | null; readonly expiresAt: Date },
  now: Date,
): boolean {
  return session.revokedAt === null && session.expiresAt.getTime() > now.getTime();
}

export function isResetTokenUsable(
  token: { readonly usedAt: Date | null; readonly expiresAt: Date },
  now: Date,
): boolean {
  return token.usedAt === null && token.expiresAt.getTime() > now.getTime();
}

/**
 * Tautan reset memakai fragmen URL (#token=...) agar token tidak ikut terkirim
 * ke server dalam URL (dan tidak muncul di log akses/proxy). Token baru dikirim
 * ke API lewat body POST setelah halaman dibuka di browser.
 */
export function buildResetUrl(appUrl: string, token: string): string {
  const base = appUrl.replace(/\/+$/, '');
  return `${base}/atur-ulang-kata-sandi#token=${encodeURIComponent(token)}`;
}

/** Pesan generik yang sama untuk email terdaftar maupun tidak (anti-enumerasi). */
export const RESET_REQUEST_MESSAGE =
  'Jika email tersebut terdaftar, kami sudah mengirim tautan atur ulang kata sandi. Periksa kotak masuk Anda.';

/** Kunci bucket rate limit: SHA-256 hex, sehingga email/IP mentah tidak disimpan. */
export function rateLimitBucketKey(scope: string, ...parts: string[]): string {
  return createHash('sha256').update([scope, ...parts].join(':'), 'utf8').digest('hex');
}
