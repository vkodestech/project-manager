import { validateProfileUpdate } from '@/domain/profile';
import { requireApiUser } from '@/server/api-auth';
import {
  isSameOriginRequest,
  jsonError,
  jsonOk,
  readJsonBody,
  rejectCsrf,
  withApi,
} from '@/server/http';
import { logEvent } from '@/server/logger';
import { updateProfile } from '@/server/profile';

export const runtime = 'nodejs';

/** PATCH /api/profile — update the signed-in user's name and email. */
export async function PATCH(request: Request): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiUser();
    if (!auth.ok) return auth.response;

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Invalid request.');

    const parsed = validateProfileUpdate(body);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Please check your profile details.', {
        fields: parsed.fields,
      });
    }

    const result = await updateProfile(auth.user.id, parsed.value);
    if (!result.ok) {
      logEvent('info', 'profile.email_taken', { requestId });
      return jsonError(409, 'EMAIL_TAKEN', 'Email is already registered. Please use another email.', {
        fields: { email: 'Email is already registered.' },
      });
    }

    logEvent('info', 'profile.updated', { requestId });
    return jsonOk({ user: result.user });
  });
}
