import { readInvitationToken } from '@/domain/invitations';
import { requireApiUser } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, readJsonBody, rejectCsrf, withApi } from '@/server/http';
import { logEvent } from '@/server/logger';
import { acceptTeamInvitation } from '@/server/team-invitations';
import { setTeamCookie } from '@/server/workspace';

export const runtime = 'nodejs';

const NOT_FOUND_MESSAGE = 'Undangan tidak ditemukan atau tautan tidak valid.';

/** POST /api/invitations/terima — terima undangan; single-use dan email harus cocok. */
export async function POST(request: Request): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiUser();
    if (!auth.ok) return auth.response;

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Permintaan tidak valid.');
    const token = readInvitationToken(body);
    if (!token) return jsonError(404, 'INVITATION_NOT_FOUND', NOT_FOUND_MESSAGE);

    const result = await acceptTeamInvitation(auth.user, token);
    if (!result.ok) {
      switch (result.code) {
        case 'NOT_FOUND':
          return jsonError(404, 'INVITATION_NOT_FOUND', result.message);
        case 'EMAIL_MISMATCH':
          return jsonError(403, 'EMAIL_MISMATCH', result.message);
        case 'EXPIRED':
          return jsonError(410, 'INVITATION_EXPIRED', result.message);
        case 'ACCEPTED':
          return jsonError(409, 'INVITATION_USED', result.message);
        case 'REVOKED':
          return jsonError(409, 'INVITATION_REVOKED', result.message);
      }
    }

    const response = jsonOk({
      ok: true,
      team: { id: result.teamId, name: result.teamName },
      role: result.role,
      alreadyMember: result.alreadyMember,
    });
    setTeamCookie(response, result.teamId);
    logEvent('info', 'team.invitation.accepted', {
      requestId,
      teamId: result.teamId,
      alreadyMember: result.alreadyMember,
    });
    return response;
  });
}
