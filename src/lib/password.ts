import { hash, verify } from '@node-rs/argon2';

/**
 * Password hashing with Argon2id (parameters match OWASP recommendations:
 * 19 MiB memory, 2 iterations, parallelism 1). This module is server-only —
 * never import it from client components.
 */

// No `algorithm`/`version`: the @node-rs/argon2 default is Argon2id v0x13.
export const ARGON2_OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
} as const;

/**
 * Dummy hash to equalize response time when an email is not registered
 * (prevents account enumeration through timing). Not a user password hash.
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
 * Verify a password. When the stored hash is invalid (e.g. a legacy account
 * placeholder), still run verification against the dummy hash so the response
 * time is equivalent, then return false.
 */
export async function verifyPassword(
  storedHash: string | null | undefined,
  password: string,
): Promise<boolean> {
  if (!storedHash || !looksLikeArgon2Hash(storedHash)) {
    try {
      await verify(DUMMY_PASSWORD_HASH, password);
    } catch {
      // ignore: the result is always false
    }
    return false;
  }
  try {
    return await verify(storedHash, password);
  } catch {
    return false;
  }
}

/** Run a dummy verification for an unregistered email. */
export async function verifyDummyPassword(password: string): Promise<void> {
  try {
    await verify(DUMMY_PASSWORD_HASH, password);
  } catch {
    // ignore
  }
}
