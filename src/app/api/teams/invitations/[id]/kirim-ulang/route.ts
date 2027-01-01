import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, rejectCsrf, withApi } from '@/server/http';
import { resendTeamInvitation } from '@/server/team-invitations';

export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string }>;
}

/** POST /api/teams/invitations/[id]/kirim-ulang — token lama dicabut, token baru dikirim. */
export async function POST(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;
    if (auth.role !== 'ADMIN') {
      return jsonError(403, 'FORBIDDEN', 'Hanya admin tim yang dapat mengirim ulang undangan.');
    }

    const { id } = await context.params;
    const result = await resendTeamInvitation({
      teamId: auth.teamId,
      invitationId: id,
      invitedById: auth.user.id,
      inviterName: auth.user.name,
      requestId,
    });
    if (!result.ok) {
      if (result.code === 'NOT_FOUND') {
        return jsonError(404, 'INVITATION_NOT_FOUND', result.message);
      }
      if (result.code === 'ALREADY_MEMBER') {
        return jsonError(409, 'ALREADY_MEMBER', result.message);
      }
      if (result.code === 'INVITATION_EXISTS') {
        return jsonError(409, 'INVITATION_EXISTS', result.message);
      }
      if (result.code === 'REVOKED') {
        return jsonError(409, 'INVITATION_REVOKED', result.message);
      }
      return jsonError(409, 'INVITATION_ACCEPTED', result.message);
    }

    return jsonOk({ invitation: result.invitation, emailSent: result.emailSent });
  });
}
