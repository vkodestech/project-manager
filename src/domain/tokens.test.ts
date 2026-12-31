import { describe, expect, it } from 'vitest';
import {
  generateToken,
  hashToken,
  isTokenHashFormat,
  TOKEN_HASH_HEX_LENGTH,
  verifyTokenHash,
} from './tokens';

describe('token undangan/reset', () => {
  it('menghasilkan token acak yang berbeda dan cukup panjang (32 byte)', () => {
    const a = generateToken();
    const b = generateToken();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(43); // base64url dari 32 byte
    expect(a).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('hashToken deterministik, 64 hex lowercase, dan tidak sama dengan plaintext', () => {
    const token = generateToken();
    const hash = hashToken(token);
    expect(hash).toBe(hashToken(token));
    expect(hash).toHaveLength(TOKEN_HASH_HEX_LENGTH);
    expect(isTokenHashFormat(hash)).toBe(true);
    expect(hash).not.toBe(token);
    expect(hash).not.toContain(token);
  });

  it('verifyTokenHash cocok untuk token yang benar dan gagal untuk yang salah', () => {
    const token = generateToken();
    const hash = hashToken(token);
    expect(verifyTokenHash(token, hash)).toBe(true);
    expect(verifyTokenHash(`${token}x`, hash)).toBe(false);
    expect(verifyTokenHash(generateToken(), hash)).toBe(false);
  });

  it('verifyTokenHash menolak hash dengan format tidak valid tanpa melempar', () => {
    expect(verifyTokenHash('token', '')).toBe(false);
    expect(verifyTokenHash('token', 'plaintext')).toBe(false);
    expect(verifyTokenHash('token', 'Z'.repeat(64))).toBe(false);
  });
});
