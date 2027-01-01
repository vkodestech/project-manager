import { requireApiUser } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, readJsonBody, rejectCsrf, withApi } from '@/server/http';
import { getMembership, setTeamCookie } from '@/server/workspace';

export const runtime = 'nodejs';

/** POST /api/teams/aktif — pilih tim aktif (disimpan di cookie pm_team). */
export async function POST(request: Request): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiUser();
    if (!auth.ok) return auth.response;

    const body = await readJsonBody(request);
    if (!body || typeof body.teamId !== 'string' || body.teamId.trim().length === 0) {
      return jsonError(400, 'INVALID_BODY', 'Permintaan tidak valid.');
    }
    const teamId = body.teamId.trim();

    const membership = await getMembership(auth.user.id, teamId);
    if (!membership) {
      return jsonError(404, 'TEAM_NOT_FOUND', 'Tim tidak ditemukan.');
    }

    const response = jsonOk({ teamId });
    setTeamCookie(response, teamId);
    return response;
  });
}
