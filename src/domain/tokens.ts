import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * Random tokens for team invitations and password resets.
 * The plaintext token may only be sent to the user; the database only stores
 * its SHA-256 hex hash (64 characters). SHA-256 is sufficient because the token
 * has 256 bits of entropy (unlike passwords, which need a slow KDF).
 */

export const TOKEN_BYTES = 32;
export const TOKEN_HASH_HEX_LENGTH = 64;

const TOKEN_HASH_PATTERN = /^[0-9a-f]{64}$/;

export function generateToken(bytes: number = TOKEN_BYTES): string {
  return randomBytes(bytes).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function isTokenHashFormat(value: string): boolean {
  return TOKEN_HASH_PATTERN.test(value);
}

export function verifyTokenHash(token: string, expectedHash: string): boolean {
  if (!isTokenHashFormat(expectedHash)) return false;
  const actual = Buffer.from(hashToken(token), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
