import 'server-only';
import { prisma } from '@/lib/db';
import { rateLimitBucketKey } from '@/domain/auth';

/**
 * Rate limit autentikasi berbasis tabel AuthAttempt (sliding window).
 * Kunci bucket di-hash (SHA-256) sehingga email/IP mentah tidak tersimpan.
 */

export { rateLimitBucketKey };

export interface RateLimitRule {
  readonly limit: number;
  readonly windowMs: number;
}

export interface RateLimitStatus {
  readonly blocked: boolean;
  readonly retryAfterSeconds: number;
}

const CLEANUP_RETENTION_MS = 24 * 60 * 60 * 1000;

function retryAfterFor(oldestAt: Date, windowMs: number, now: Date): number {
  const remainingMs = oldestAt.getTime() + windowMs - now.getTime();
  return Math.max(1, Math.ceil(remainingMs / 1000));
}

/** Cek tanpa mencatat percobaan (dipakai login: hanya kegagalan yang dicatat). */
export async function checkRateLimit(
  bucket: string,
  rule: RateLimitRule,
  now: Date = new Date(),
): Promise<RateLimitStatus> {
  const since = new Date(now.getTime() - rule.windowMs);
  const attempts = await prisma.authAttempt.findMany({
    where: { bucket, createdAt: { gt: since } },
    orderBy: { createdAt: 'asc' },
    select: { createdAt: true },
    take: rule.limit,
  });
  if (attempts.length < rule.limit) return { blocked: false, retryAfterSeconds: 0 };
  const oldest = attempts[0];
  if (!oldest) return { blocked: false, retryAfterSeconds: 0 };
  return { blocked: true, retryAfterSeconds: retryAfterFor(oldest.createdAt, rule.windowMs, now) };
}

export async function recordAuthAttempt(bucket: string, now: Date = new Date()): Promise<void> {
  await prisma.authAttempt.create({ data: { bucket, createdAt: now } });
}

/**
 * Cek lalu catat percobaan secara atomik (dipakai daftar & lupa kata sandi,
 * yang menghitung semua percobaan). Memakai advisory lock PostgreSQL per
 * bucket agar permintaan paralel tidak lolos melewati batas.
 */
export async function consumeAuthAttempt(
  bucket: string,
  rule: RateLimitRule,
  now: Date = new Date(),
): Promise<RateLimitStatus> {
  return prisma.$transaction(async (tx) => {
    // Bungkus dalam subquery: Prisma tidak dapat mendeserialisasi kolom void.
    await tx.$queryRaw`SELECT 1::int AS ok FROM (SELECT pg_advisory_xact_lock(hashtext(${bucket}))) AS _lock`;
    const since = new Date(now.getTime() - rule.windowMs);
    const attempts = await tx.authAttempt.findMany({
      where: { bucket, createdAt: { gt: since } },
      orderBy: { createdAt: 'asc' },
      select: { createdAt: true },
      take: rule.limit,
    });
    const oldest = attempts[0];
    if (attempts.length >= rule.limit && oldest) {
      return { blocked: true, retryAfterSeconds: retryAfterFor(oldest.createdAt, rule.windowMs, now) };
    }
    await tx.authAttempt.create({ data: { bucket, createdAt: now } });
    await tx.authAttempt.deleteMany({
      where: { createdAt: { lt: new Date(now.getTime() - CLEANUP_RETENTION_MS) } },
    });
    return { blocked: false, retryAfterSeconds: 0 };
  });
}
