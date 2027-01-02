import { describe, expect, it } from 'vitest';
import {
  generateToken,
  hashToken,
  isTokenHashFormat,
  TOKEN_HASH_HEX_LENGTH,
  verifyTokenHash,
} from './tokens';

describe('invitation/reset tokens', () => {
  it('generates distinct random tokens that are long enough (32 bytes)', () => {
    const a = generateToken();
    const b = generateToken();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(43); // base64url of 32 bytes
    expect(a).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('hashToken is deterministic, 64 lowercase hex characters, and differs from plaintext', () => {
    const token = generateToken();
    const hash = hashToken(token);
    expect(hash).toBe(hashToken(token));
    expect(hash).toHaveLength(TOKEN_HASH_HEX_LENGTH);
    expect(isTokenHashFormat(hash)).toBe(true);
    expect(hash).not.toBe(token);
    expect(hash).not.toContain(token);
  });

  it('verifyTokenHash matches the right token and fails for the wrong one', () => {
    const token = generateToken();
    const hash = hashToken(token);
    expect(verifyTokenHash(token, hash)).toBe(true);
    expect(verifyTokenHash(`${token}x`, hash)).toBe(false);
    expect(verifyTokenHash(generateToken(), hash)).toBe(false);
  });

  it('verifyTokenHash rejects badly formatted hashes without throwing', () => {
    expect(verifyTokenHash('token', '')).toBe(false);
    expect(verifyTokenHash('token', 'plaintext')).toBe(false);
    expect(verifyTokenHash('token', 'Z'.repeat(64))).toBe(false);
  });
});
