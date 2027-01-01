import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, rejectCsrf, withApi } from '@/server/http';
import { logEvent } from '@/server/logger';
import { leaveTeamForUser } from '@/server/team-members';
import { clearTeamCookie, listMemberships, setTeamCookie } from '@/server/workspace';

export const runtime = 'nodejs';

/** POST /api/teams/keluar — tinggalkan tim aktif (MEMBER maupun ADMIN; admin terakhir ditolak). */
export async function POST(request: Request): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const result = await leaveTeamForUser(auth.teamId, auth.user.id);
    if (!result.ok) {
      if (result.code === 'NOT_FOUND') {
        return jsonError(404, 'TEAM_NOT_FOUND', 'Tim tidak ditemukan.');
      }
      return jsonError(409, 'LAST_ADMIN', result.message);
    }

    const remaining = await listMemberships(auth.user.id);
    const next = remaining[0] ?? null;
    const response = jsonOk({ ok: true, nextTeamId: next?.teamId ?? null });
    if (next) setTeamCookie(response, next.teamId);
    else clearTeamCookie(response);
    logEvent('info', 'team.member.left', { requestId, teamId: auth.teamId });
    return response;
  });
}
