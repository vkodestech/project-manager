import {
  PASSWORD_CHANGE_FAILURE_WINDOW_MS,
  PASSWORD_CHANGE_MAX_FAILURES,
  validatePasswordChange,
} from '@/domain/profile';
import { requireApiUser } from '@/server/api-auth';
import { getCurrentSessionToken } from '@/server/auth';
import {
  getClientIp,
  isSameOriginRequest,
  jsonError,
  jsonOk,
  readJsonBody,
  rejectCsrf,
  withApi,
} from '@/server/http';
import { logEvent } from '@/server/logger';
import { changePassword } from '@/server/profile';
import { checkRateLimit, rateLimitBucketKey, recordAuthAttempt } from '@/server/rate-limit';

export const runtime = 'nodejs';

/** POST /api/profile/password — change the signed-in user's password. */
export async function POST(request: Request): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiUser();
    if (!auth.ok) return auth.response;

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Invalid request.');

    const parsed = validatePasswordChange(body);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Please check your password details.', {
        fields: parsed.fields,
      });
    }

    const ip = getClientIp(request);
    const bucket = rateLimitBucketKey('profile-password', auth.user.id, ip);
    const limit = await checkRateLimit(bucket, {
      limit: PASSWORD_CHANGE_MAX_FAILURES,
      windowMs: PASSWORD_CHANGE_FAILURE_WINDOW_MS,
    });
    if (limit.blocked) {
      logEvent('warn', 'profile.password_change.rate_limited', { requestId });
      return jsonError(
        429,
        'RATE_LIMITED',
        'Too many password change attempts. Please try again later.',
        { headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
      );
    }

    const token = await getCurrentSessionToken();
    const result = await changePassword(auth.user.id, parsed.value, token);
    if (!result.ok) {
      await recordAuthAttempt(bucket);
      logEvent('warn', 'profile.password_change.failed', { requestId });
      return jsonError(422, 'INVALID_CURRENT_PASSWORD', 'Current password is incorrect.', {
        fields: { currentPassword: 'Current password is incorrect.' },
      });
    }

    logEvent('info', 'profile.password_changed', { requestId });
    return jsonOk({
      ok: true,
      message: 'Password updated. Other active sessions have been signed out.',
    });
  });
}
