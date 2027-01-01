import { cookies } from 'next/headers';
import {
  clearSessionCookie,
  revokeSessionByToken,
  SESSION_COOKIE_NAME,
} from '@/server/auth';
import {
  isSameOriginRequest,
  jsonOk,
  rejectCsrf,
  withApi,
} from '@/server/http';
import { logEvent } from '@/server/logger';

export const runtime = 'nodejs';

export async function POST(request: Request): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);

    const store = await cookies();
    const token = store.get(SESSION_COOKIE_NAME)?.value;
    if (token) await revokeSessionByToken(token);

    const response = jsonOk({ ok: true });
    clearSessionCookie(response);
    logEvent('info', 'auth.logout', { requestId });
    return response;
  });
}
