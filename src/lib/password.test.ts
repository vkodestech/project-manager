import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password';

describe('password (argon2id)', () => {
  it('produces an argon2id hash and can verify it', async () => {
    const hashed = await hashPassword('test-secret-123');
    expect(hashed.startsWith('$argon2id$')).toBe(true);
    expect(hashed).not.toContain('test-secret-123');
    expect(await verifyPassword(hashed, 'test-secret-123')).toBe(true);
    expect(await verifyPassword(hashed, 'test-secret-124')).toBe(false);
  });

  it('rejects placeholder / unknown hashes without throwing', async () => {
    expect(await verifyPassword('disabled:login-not-implemented', 'anything')).toBe(false);
    expect(await verifyPassword(null, 'anything')).toBe(false);
    expect(await verifyPassword('not-a-hash', 'anything')).toBe(false);
  });
});
