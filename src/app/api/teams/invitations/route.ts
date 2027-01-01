import { validateInvitationCreate } from '@/domain/invitations';
import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, readJsonBody, rejectCsrf, withApi } from '@/server/http';
import { inviteTeamMember, listTeamInvitations } from '@/server/team-invitations';

export const runtime = 'nodejs';

const ADMIN_VIEW_MESSAGE = 'Hanya admin tim yang dapat melihat undangan.';
const ADMIN_INVITE_MESSAGE = 'Hanya admin tim yang dapat mengundang anggota.';

/** GET /api/teams/invitations — daftar undangan aktif/kedaluwarsa tim aktif (khusus ADMIN). */
export async function GET(request: Request): Promise<Response> {
  return withApi(request, async () => {
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;
    if (auth.role !== 'ADMIN') return jsonError(403, 'FORBIDDEN', ADMIN_VIEW_MESSAGE);

    const invitations = await listTeamInvitations(auth.teamId);
    return jsonOk({ invitations });
  });
}

/** POST /api/teams/invitations — buat undangan baru + kirim email (khusus ADMIN). */
export async function POST(request: Request): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;
    if (auth.role !== 'ADMIN') return jsonError(403, 'FORBIDDEN', ADMIN_INVITE_MESSAGE);

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Permintaan tidak valid.');

    const parsed = validateInvitationCreate(body);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Periksa kembali data undangan.', {
        fields: parsed.fields,
      });
    }

    const result = await inviteTeamMember({
      teamId: auth.teamId,
      email: parsed.value.email,
      role: parsed.value.role,
      invitedById: auth.user.id,
      inviterName: auth.user.name,
      requestId,
    });
    if (!result.ok) {
      if (result.code === 'ALREADY_MEMBER') {
        return jsonError(409, 'ALREADY_MEMBER', result.message, {
          fields: { email: result.message },
        });
      }
      if (result.code === 'INVITATION_EXISTS') {
        return jsonError(409, 'INVITATION_EXISTS', result.message, {
          fields: { email: result.message },
        });
      }
      return jsonError(404, 'TEAM_NOT_FOUND', result.message);
    }

    return jsonOk({ invitation: result.invitation, emailSent: result.emailSent }, 201);
  });
}
