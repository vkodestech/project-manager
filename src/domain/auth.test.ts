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

describe('validasi autentikasi', () => {
  it('menormalkan nama (trim) dan menolak nama kosong/terlalu panjang', () => {
    expect(validateName('  Budi Santoso  ')).toBe('Budi Santoso');
    expect(() => validateName('   ')).toThrow(AuthValidationError);
    expect(() => validateName('a'.repeat(121))).toThrow(/maksimal 120/);
  });

  it('menormalkan email ke lowercase dan menolak format salah', () => {
    expect(validateEmail('  Budi@Example.COM ')).toBe('budi@example.com');
    expect(() => validateEmail('bukan-email')).toThrow('Format email tidak valid.');
    expect(() => validateEmail(123)).toThrow('Format email tidak valid.');
  });

  it('menolak kata sandi di bawah 8 karakter dengan pesan yang menyebut minimum', () => {
    expect(PASSWORD_MIN_LENGTH).toBe(8);
    expect(() => validatePassword('1234567')).toThrow('Kata sandi minimal 8 karakter.');
    expect(() => validatePassword('')).toThrow('Kata sandi minimal 8 karakter.');
    expect(() => validatePassword(undefined)).toThrow('Kata sandi minimal 8 karakter.');
    expect(() => validatePassword('a'.repeat(129))).toThrow('Kata sandi maksimal 128 karakter.');
    expect(validatePassword('12345678')).toBe('12345678');
  });

  it('mengumpulkan semua galat pendaftaran sekaligus', () => {
    const result = validateRegistration({ name: ' ', email: 'x', password: 'pendek' });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fields.name).toContain('Nama');
    expect(result.fields.email).toBe('Format email tidak valid.');
    expect(result.fields.password).toBe('Kata sandi minimal 8 karakter.');
  });

  it('menerima pendaftaran valid dengan email lowercase', () => {
    const result = validateRegistration({
      name: ' Siti ',
      email: 'SITI@Example.com',
      password: 'kata-sandi-kuat',
    });
    expect(result).toEqual({
      ok: true,
      value: { name: 'Siti', email: 'siti@example.com', password: 'kata-sandi-kuat' },
    });
  });

  it('validasi login meminta email valid dan kata sandi terisi', () => {
    const bad = validateLogin({ email: 'salah', password: '' });
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.fields.email).toBe('Format email tidak valid.');
      expect(bad.fields.password).toBe('Kata sandi wajib diisi.');
    }
    const ok = validateLogin({ email: 'A@B.co', password: 'rahasia' });
    expect(ok).toEqual({ ok: true, value: { email: 'a@b.co', password: 'rahasia' } });
  });

  it('validasi reset menolak token dengan format salah dan kata sandi pendek', () => {
    const bad = validateResetPassword({ token: 'pendek', password: '123' });
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.fields.token).toContain('tidak valid');
      expect(bad.fields.password).toBe('Kata sandi minimal 8 karakter.');
    }
    const token = generateToken();
    const ok = validateResetPassword({ token, password: 'kata-sandi-baru' });
    expect(ok).toEqual({ ok: true, value: { token, password: 'kata-sandi-baru' } });
  });
});

describe('masa berlaku sesi dan token reset', () => {
  it('sesi berlaku 7 hari dan tidak aktif bila dicabut/kedaluwarsa', () => {
    expect(SESSION_TTL_MS).toBe(7 * 24 * 60 * 60 * 1000);
    const expiresAt = createSessionExpiry(NOW);
    expect(expiresAt.toISOString()).toBe('2027-01-07T10:00:00.000Z');
    expect(isSessionActive({ revokedAt: null, expiresAt }, NOW)).toBe(true);
    expect(isSessionActive({ revokedAt: NOW, expiresAt }, NOW)).toBe(false);
    expect(isSessionActive({ revokedAt: null, expiresAt: NOW }, NOW)).toBe(false);
  });

  it('token reset berlaku 1 jam, sekali pakai, dan menolak kedaluwarsa', () => {
    expect(RESET_TOKEN_TTL_MS).toBe(60 * 60 * 1000);
    const expiresAt = createPasswordResetExpiry(NOW);
    expect(expiresAt.toISOString()).toBe('2026-12-31T11:00:00.000Z');
    expect(isResetTokenUsable({ usedAt: null, expiresAt }, NOW)).toBe(true);
    expect(isResetTokenUsable({ usedAt: NOW, expiresAt }, NOW)).toBe(false);
    expect(isResetTokenUsable({ usedAt: null, expiresAt: NOW }, NOW)).toBe(false);
  });

  it('memvalidasi format token sesi dan token reset', () => {
    const token = generateToken();
    expect(isValidSessionTokenFormat(token)).toBe(true);
    expect(isValidResetTokenFormat(token)).toBe(true);
    expect(isValidSessionTokenFormat('abc')).toBe(false);
    expect(isValidResetTokenFormat('abc')).toBe(false);
    expect(isValidResetTokenFormat('<script>')).toBe(false);
  });

  it('membuat URL reset dengan token di fragmen, bukan query', () => {
    const url = buildResetUrl('https://pm.example.com/', 'tok_en-123');
    expect(url).toBe('https://pm.example.com/atur-ulang-kata-sandi#token=tok_en-123');
    expect(url).not.toContain('?token=');
  });

  it('bucket rate limit berupa SHA-256 hex yang stabil', () => {
    const a = rateLimitBucketKey('login', 'budi@example.com', '127.0.0.1');
    const b = rateLimitBucketKey('login', 'budi@example.com', '127.0.0.1');
    const c = rateLimitBucketKey('login', 'budi@example.com', '127.0.0.2');
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).not.toContain('budi');
  });

  it('konstanta rate limit sesuai PRD', () => {
    expect(LOGIN_FAILURE_WINDOW_MS).toBe(15 * 60 * 1000);
  });
});
