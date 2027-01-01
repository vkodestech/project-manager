import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, rejectCsrf, withApi } from '@/server/http';
import { logEvent } from '@/server/logger';
import { revokeTeamInvitation } from '@/server/team-invitations';

export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string }>;
}

/** POST /api/teams/invitations/[id]/batalkan — batalkan undangan aktif (khusus ADMIN). */
export async function POST(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;
    if (auth.role !== 'ADMIN') {
      return jsonError(403, 'FORBIDDEN', 'Hanya admin tim yang dapat membatalkan undangan.');
    }

    const { id } = await context.params;
    const result = await revokeTeamInvitation(auth.teamId, id);
    if (!result.ok) {
      if (result.code === 'NOT_FOUND') {
        return jsonError(404, 'INVITATION_NOT_FOUND', result.message);
      }
      return jsonError(409, 'INVITATION_ACCEPTED', result.message);
    }

    logEvent('info', 'team.invitation.revoked', { requestId, teamId: auth.teamId, invitationId: id });
    return jsonOk({ ok: true, id: result.id });
  });
}
