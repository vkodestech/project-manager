import { prisma } from '@/lib/db';
import { REGISTER_MAX_ATTEMPTS, REGISTER_WINDOW_MS, validateRegistration } from '@/domain/auth';
import { hashPassword } from '@/lib/password';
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
import { consumeAuthAttempt, rateLimitBucketKey } from '@/server/rate-limit';

export const runtime = 'nodejs';

export async function POST(request: Request): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    try {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);

    const ip = getClientIp(request);
    const bucket = rateLimitBucketKey('register', ip);
    const limit = await consumeAuthAttempt(bucket, {
      limit: REGISTER_MAX_ATTEMPTS,
      windowMs: REGISTER_WINDOW_MS,
    });
    if (limit.blocked) {
      logEvent('warn', 'auth.register.rate_limited', { requestId });
      return jsonError(
        429,
        'RATE_LIMITED',
        'Too many registration attempts. Please try again later.',
        { headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
      );
    }

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Invalid request.');

    const parsed = validateRegistration(body);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Please check your registration details.', {
        fields: parsed.fields,
      });
    }
    const { name, email, password } = parsed.value;

    const passwordHash = await hashPassword(password);
    let user: { id: string; name: string; email: string };
    try {
      user = await prisma.user.create({
        data: { name, email, passwordHash },
        select: { id: true, name: true, email: true },
      });
    } catch (error) {
      if (errorCodeOf(error) === 'P2002') {
        logEvent('info', 'auth.register.email_taken', { requestId });
        return jsonError(409, 'EMAIL_TAKEN', 'Email is already registered. Please sign in.', {
          fields: { email: 'Email is already registered.' },
        });
      }
      throw error;
    }

    const session = await createSession(user.id);
    const response = jsonOk({ user }, 201);
    setSessionCookie(response, session.token, session.expiresAt);
    logEvent('info', 'auth.register.success', { requestId });
    return response;
    } catch (error) {
      logEvent('error', 'auth.unhandled', {
        requestId,
        errorName: errorNameOf(error),
        errorCode: errorCodeOf(error),
      });
      return jsonError(500, 'INTERNAL_ERROR', 'An error occurred on the server. Please try again.');
    }
  });
}
