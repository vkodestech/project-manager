import { describe, expect, it } from 'vitest';
import {
  AuthValidationError,
  LOGIN_FAILURE_WINDOW_MS,
  PASSWORD_MIN_LENGTH,
  RESET_TOKEN_TTL_MS,
  SESSION_TTL_MS,
  buildResetUrl,
  createPasswordResetExpiry,
  createSessionExpiry,
  isValidResetTokenFormat,
  isValidSessionTokenFormat,
  isResetTokenUsable,
  isSessionActive,
  rateLimitBucketKey,
  validateEmail,
  validateLogin,
  validateName,
  validatePassword,
  validateRegistration,
  validateResetPassword,
} from './auth';
import { generateToken } from './tokens';

const NOW = new Date('2026-12-31T10:00:00.000Z');

describe('authentication validation', () => {
  it('normalizes names (trim) and rejects empty or too-long names', () => {
    expect(validateName('  Budi Santoso  ')).toBe('Budi Santoso');
    expect(() => validateName('   ')).toThrow(AuthValidationError);
    expect(() => validateName('a'.repeat(121))).toThrow(/at most 120/);
  });

  it('normalizes email to lowercase and rejects invalid formats', () => {
    expect(validateEmail('  Budi@Example.COM ')).toBe('budi@example.com');
    expect(() => validateEmail('not-an-email')).toThrow('Invalid email format.');
    expect(() => validateEmail(123)).toThrow('Invalid email format.');
  });

  it('rejects passwords under 8 characters with a message stating the minimum', () => {
    expect(PASSWORD_MIN_LENGTH).toBe(8);
    expect(() => validatePassword('1234567')).toThrow('Password must be at least 8 characters.');
    expect(() => validatePassword('')).toThrow('Password must be at least 8 characters.');
    expect(() => validatePassword(undefined)).toThrow('Password must be at least 8 characters.');
    expect(() => validatePassword('a'.repeat(129))).toThrow('Password must be at most 128 characters.');
    expect(validatePassword('12345678')).toBe('12345678');
  });

  it('collects all registration errors at once', () => {
    const result = validateRegistration({ name: ' ', email: 'x', password: 'short' });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fields.name).toContain('Name');
    expect(result.fields.email).toBe('Invalid email format.');
    expect(result.fields.password).toBe('Password must be at least 8 characters.');
  });

  it('accepts valid registration with a lowercase email', () => {
    const result = validateRegistration({
      name: ' Siti ',
      email: 'SITI@Example.com',
      password: 'strong-password',
    });
    expect(result).toEqual({
      ok: true,
      value: { name: 'Siti', email: 'siti@example.com', password: 'strong-password' },
    });
  });

  it('login validation requires a valid email and a filled password', () => {
    const bad = validateLogin({ email: 'wrong', password: '' });
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.fields.email).toBe('Invalid email format.');
      expect(bad.fields.password).toBe('Password is required.');
    }
    const ok = validateLogin({ email: 'A@B.co', password: 'secret' });
    expect(ok).toEqual({ ok: true, value: { email: 'a@b.co', password: 'secret' } });
  });

  it('reset validation rejects badly formatted tokens and short passwords', () => {
    const bad = validateResetPassword({ token: 'short', password: '123' });
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.fields.token).toContain('invalid');
      expect(bad.fields.password).toBe('Password must be at least 8 characters.');
    }
    const token = generateToken();
    const ok = validateResetPassword({ token, password: 'new-password' });
    expect(ok).toEqual({ ok: true, value: { token, password: 'new-password' } });
  });
});

describe('session and reset token lifetimes', () => {
  it('sessions are valid for 7 days and inactive when revoked or expired', () => {
    expect(SESSION_TTL_MS).toBe(7 * 24 * 60 * 60 * 1000);
    const expiresAt = createSessionExpiry(NOW);
    expect(expiresAt.toISOString()).toBe('2027-01-07T10:00:00.000Z');
    expect(isSessionActive({ revokedAt: null, expiresAt }, NOW)).toBe(true);
    expect(isSessionActive({ revokedAt: NOW, expiresAt }, NOW)).toBe(false);
    expect(isSessionActive({ revokedAt: null, expiresAt: NOW }, NOW)).toBe(false);
  });

  it('reset tokens are valid for 1 hour, single-use, and reject expired ones', () => {
    expect(RESET_TOKEN_TTL_MS).toBe(60 * 60 * 1000);
    const expiresAt = createPasswordResetExpiry(NOW);
    expect(expiresAt.toISOString()).toBe('2026-12-31T11:00:00.000Z');
    expect(isResetTokenUsable({ usedAt: null, expiresAt }, NOW)).toBe(true);
    expect(isResetTokenUsable({ usedAt: NOW, expiresAt }, NOW)).toBe(false);
    expect(isResetTokenUsable({ usedAt: null, expiresAt: NOW }, NOW)).toBe(false);
  });

  it('validates session and reset token formats', () => {
    const token = generateToken();
    expect(isValidSessionTokenFormat(token)).toBe(true);
    expect(isValidResetTokenFormat(token)).toBe(true);
    expect(isValidSessionTokenFormat('abc')).toBe(false);
    expect(isValidResetTokenFormat('abc')).toBe(false);
    expect(isValidResetTokenFormat('<script>')).toBe(false);
  });

  it('builds the reset URL with the token in the fragment, not the query', () => {
    const url = buildResetUrl('https://pm.example.com/', 'tok_en-123');
    expect(url).toBe('https://pm.example.com/reset-password#token=tok_en-123');
    expect(url).not.toContain('?token=');
  });

  it('rate limit bucket is a stable SHA-256 hex digest', () => {
    const a = rateLimitBucketKey('login', 'budi@example.com', '127.0.0.1');
    const b = rateLimitBucketKey('login', 'budi@example.com', '127.0.0.1');
    const c = rateLimitBucketKey('login', 'budi@example.com', '127.0.0.2');
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).not.toContain('budi');
  });

  it('rate limit constants match the PRD', () => {
    expect(LOGIN_FAILURE_WINDOW_MS).toBe(15 * 60 * 1000);
  });
});
