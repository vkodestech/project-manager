/**
 * Authentication rules (pure, no I/O).
 *
 * - Emails are normalized by normalizeEmail (trim + lowercase).
 * - Passwords must be at least 8 characters; error messages state the minimum.
 * - Sessions are valid for SESSION_TTL_DAYS days; reset tokens are valid for 1 hour and single-use.
 * - Rate limits follow PRD F1/F2.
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

/** Session token = 32 random bytes in base64url (43 characters). */
const SESSION_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
/** Reset token is sent via link; accept base64url 32–128 characters. */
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
    throw new AuthValidationError('name', 'Name is required.');
  }
  const name = raw.trim();
  if (name.length > NAME_MAX_LENGTH) {
    throw new AuthValidationError('name', `Name must be at most ${NAME_MAX_LENGTH} characters.`);
  }
  return name;
}

export function validateEmail(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new AuthValidationError('email', 'Invalid email format.');
  }
  try {
    return normalizeEmail(raw);
  } catch (error) {
    if (error instanceof InvalidEmailError) {
      throw new AuthValidationError('email', 'Invalid email format.');
    }
    throw error;
  }
}

export function validatePassword(raw: unknown): string {
  if (typeof raw !== 'string' || raw.length < PASSWORD_MIN_LENGTH) {
    throw new AuthValidationError(
      'password',
      `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`,
    );
  }
  if (raw.length > PASSWORD_MAX_LENGTH) {
    throw new AuthValidationError(
      'password',
      `Password must be at most ${PASSWORD_MAX_LENGTH} characters.`,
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
    fields.password = 'Password is required.';
  } else if (input.password.length > PASSWORD_MAX_LENGTH) {
    fields.password = `Password must be at most ${PASSWORD_MAX_LENGTH} characters.`;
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
    fields.token = 'The password reset link is invalid or has expired.';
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
 * Login/register normalization: email is normalized, but if the format is
 * invalid return null instead of throwing so the caller (login) can reply
 * with a generic credentials message without leaking validation details.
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
 * Reset links use the URL fragment (#token=...) so the token is not sent to
 * the server in the URL (and does not appear in access/proxy logs). The token
 * is sent to the API in the POST body only after the page opens in the browser.
 */
export function buildResetUrl(appUrl: string, token: string): string {
  const base = appUrl.replace(/\/+$/, '');
  return `${base}/reset-password#token=${encodeURIComponent(token)}`;
}

/** Same generic message whether the email is registered or not (anti-enumeration). */
export const RESET_REQUEST_MESSAGE =
  'If that email is registered, we have sent a password reset link. Check your inbox.';

/** Rate limit bucket key: SHA-256 hex, so raw email/IP are not stored. */
export function rateLimitBucketKey(scope: string, ...parts: string[]): string {
  return createHash('sha256').update([scope, ...parts].join(':'), 'utf8').digest('hex');
}
