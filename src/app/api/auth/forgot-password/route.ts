import { prisma } from '@/lib/db';
import {
  RESET_MAX_ATTEMPTS,
  RESET_REQUEST_MESSAGE,
  RESET_WINDOW_MS,
  buildResetUrl,
  createPasswordResetExpiry,
  validateEmail,
  AuthValidationError,
} from '@/domain/auth';
import { generateToken, hashToken } from '@/domain/tokens';
import { getMailer, sendPasswordResetEmail } from '@/server/mailer';
import {
  getClientIp,
  isSameOriginRequest,
  jsonError,
  jsonOk,
  readJsonBody,
  rejectCsrf,
  withApi,
} from '@/server/http';
import { errorCodeOf, errorNameOf, logEvent } from '@/server/logger';
import { consumeAuthAttempt, rateLimitBucketKey } from '@/server/rate-limit';

export const runtime = 'nodejs';

export async function POST(request: Request): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    try {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Permintaan tidak valid.');

    let email: string;
    try {
      email = validateEmail(body.email);
    } catch (error) {
      if (error instanceof AuthValidationError) {
        return jsonError(422, 'VALIDATION_ERROR', 'Periksa kembali alamat email Anda.', {
          fields: { email: error.message },
        });
      }
      throw error;
    }

    const ip = getClientIp(request);
    const bucket = rateLimitBucketKey('reset', email, ip);
    const limit = await consumeAuthAttempt(bucket, {
      limit: RESET_MAX_ATTEMPTS,
      windowMs: RESET_WINDOW_MS,
    });
    if (limit.blocked) {
      logEvent('warn', 'auth.password_reset.rate_limited', { requestId });
      return jsonError(
        429,
        'RATE_LIMITED',
        'Terlalu banyak permintaan atur ulang kata sandi. Silakan coba lagi nanti.',
        { headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
      );
    }

    const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });

    if (user) {
      const now = new Date();
      const token = generateToken();
      const tokenHash = hashToken(token);
      const expiresAt = createPasswordResetExpiry(now);

      // Batalkan token lama yang belum dipakai agar hanya tautan terbaru berlaku.
      await prisma.$transaction([
        prisma.passwordResetToken.updateMany({
          where: { userId: user.id, usedAt: null, expiresAt: { gt: now } },
          data: { usedAt: now },
        }),
        prisma.passwordResetToken.create({
          data: { userId: user.id, tokenHash, expiresAt, createdAt: now },
        }),
      ]);

      const appUrl = process.env.APP_URL || 'http://localhost:3000';
      const resetUrl = buildResetUrl(appUrl, token);
      try {
        await sendPasswordResetEmail(getMailer(), email, resetUrl);
        logEvent('info', 'auth.password_reset.email_sent', { requestId });
      } catch (error) {
        // Jangan catat email, token, atau URL; respons tetap generik.
        logEvent('error', 'auth.password_reset.mail_failed', {
          requestId,
          errorName: errorNameOf(error),
        });
      }
    }

    logEvent('info', 'auth.password_reset.requested', { requestId });
    return jsonOk({ message: RESET_REQUEST_MESSAGE });
    } catch (error) {
      logEvent('error', 'auth.unhandled', {
        requestId,
        errorName: errorNameOf(error),
        errorCode: errorCodeOf(error),
      });
      return jsonError(500, 'INTERNAL_ERROR', 'Terjadi kesalahan pada server. Silakan coba lagi.');
    }
  });
}
