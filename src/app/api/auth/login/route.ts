import { prisma } from '@/lib/db';
import {
  LOGIN_FAILURE_WINDOW_MS,
  LOGIN_MAX_FAILURES,
  validateLogin,
} from '@/domain/auth';
import { verifyPassword } from '@/lib/password';
import { createSession, setSessionCookie } from '@/server/auth';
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
import { checkRateLimit, rateLimitBucketKey, recordAuthAttempt } from '@/server/rate-limit';

export const runtime = 'nodejs';

const INVALID_CREDENTIALS_MESSAGE = 'Email atau kata sandi salah.';

export async function POST(request: Request): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    try {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Permintaan tidak valid.');

    const parsed = validateLogin(body);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Periksa kembali data masuk Anda.', {
        fields: parsed.fields,
      });
    }
    const { email, password } = parsed.value;

    const ip = getClientIp(request);
    const bucket = rateLimitBucketKey('login', email, ip);
    const limit = await checkRateLimit(bucket, {
      limit: LOGIN_MAX_FAILURES,
      windowMs: LOGIN_FAILURE_WINDOW_MS,
    });
    if (limit.blocked) {
      logEvent('warn', 'auth.login.rate_limited', { requestId });
      return jsonError(429, 'RATE_LIMITED', 'Terlalu banyak percobaan masuk. Silakan coba lagi nanti.', {
        headers: { 'Retry-After': String(limit.retryAfterSeconds) },
      });
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true, passwordHash: true },
    });

    // Selalu jalankan verifikasi argon2 (termasuk untuk email tak terdaftar)
    // agar waktu respons tidak membocorkan keberadaan akun.
    const valid = await verifyPassword(user?.passwordHash ?? null, password);
    if (!user || !valid) {
      await recordAuthAttempt(bucket);
      logEvent('warn', 'auth.login.failed', { requestId });
      return jsonError(401, 'INVALID_CREDENTIALS', INVALID_CREDENTIALS_MESSAGE);
    }

    const session = await createSession(user.id);
    const response = jsonOk({ user: { id: user.id, name: user.name, email: user.email } });
    setSessionCookie(response, session.token, session.expiresAt);
    logEvent('info', 'auth.login.success', { requestId });
    return response;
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
