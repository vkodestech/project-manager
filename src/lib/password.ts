import { hash, verify } from '@node-rs/argon2';

/**
 * Hash kata sandi memakai Argon2id (parameter setara rekomendasi OWASP:
 * memori 19 MiB, 2 iterasi, paralelisme 1). Modul ini khusus server — jangan
 * pernah diimpor dari komponen client.
 */

// Tanpa `algorithm`/`version`: default @node-rs/argon2 adalah Argon2id v0x13.
export const ARGON2_OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
} as const;

/**
 * Hash dummy untuk menyamakan waktu respons saat email tidak terdaftar
 * (mencegah enumerasi akun lewat timing). Bukan hash kata sandi pengguna.
 */
const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$TQDp6emxqgKVc/TkoYl/sA$CEvFso8+fI93++L+KyCezn2tF2petnxMkKq5C35bN4E';

export async function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

function looksLikeArgon2Hash(value: string): boolean {
  return value.startsWith('$argon2id$') || value.startsWith('$argon2i$') || value.startsWith('$argon2d$');
}

/**
 * Verifikasi kata sandi. Bila hash tersimpan tidak valid (mis. placeholder
 * akun lama), tetap jalankan verifikasi terhadap hash dummy agar waktu respons
 * setara, lalu kembalikan false.
 */
export async function verifyPassword(
  storedHash: string | null | undefined,
  password: string,
): Promise<boolean> {
  if (!storedHash || !looksLikeArgon2Hash(storedHash)) {
    try {
      await verify(DUMMY_PASSWORD_HASH, password);
    } catch {
      // abaikan: hasil selalu false
    }
    return false;
  }
  try {
    return await verify(storedHash, password);
  } catch {
    return false;
  }
}

/** Jalankan verifikasi dummy untuk email yang tidak terdaftar. */
export async function verifyDummyPassword(password: string): Promise<void> {
  try {
    await verify(DUMMY_PASSWORD_HASH, password);
  } catch {
    // abaikan
  }
}
