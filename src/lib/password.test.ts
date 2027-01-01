import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password';

describe('password (argon2id)', () => {
  it('menghasilkan hash argon2id dan dapat diverifikasi', async () => {
    const hashed = await hashPassword('rahasia-uji-123');
    expect(hashed.startsWith('$argon2id$')).toBe(true);
    expect(hashed).not.toContain('rahasia-uji-123');
    expect(await verifyPassword(hashed, 'rahasia-uji-123')).toBe(true);
    expect(await verifyPassword(hashed, 'rahasia-uji-124')).toBe(false);
  });

  it('menolak hash placeholder / tidak dikenal tanpa melempar', async () => {
    expect(await verifyPassword('disabled:login-belum-diimplementasikan', 'apa saja')).toBe(false);
    expect(await verifyPassword(null, 'apa saja')).toBe(false);
    expect(await verifyPassword('bukan-hash', 'apa saja')).toBe(false);
  });
});
