import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, readJsonBody, rejectCsrf, withApi } from '@/server/http';
import { logEvent } from '@/server/logger';
import {
  changeTeamMemberRole,
  removeTeamMemberFromTeam,
} from '@/server/team-members';
import { clearTeamCookie, listMemberships, setTeamCookie } from '@/server/workspace';

export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string }>;
}

const ADMIN_ROLE_MESSAGE = 'Only team admins can change member roles.';
const ADMIN_REMOVE_MESSAGE = 'Only team admins can remove members.';

/** PATCH /api/teams/members/[id] — change a member's role (active team ADMIN only). */
export async function PATCH(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;
    if (auth.role !== 'ADMIN') return jsonError(403, 'FORBIDDEN', ADMIN_ROLE_MESSAGE);

    const { id } = await context.params;
    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Invalid request.');

    const role = body.role === 'ADMIN' || body.role === 'MEMBER' ? body.role : null;
    if (!role) {
      return jsonError(422, 'VALIDATION_ERROR', 'Check the member role again.', {
        fields: { role: 'Role must be Admin or Member.' },
      });
    }

    const result = await changeTeamMemberRole(auth.teamId, id, role);
    if (!result.ok) {
      if (result.code === 'NOT_FOUND') {
        return jsonError(404, 'MEMBER_NOT_FOUND', 'Member not found.');
      }
      return jsonError(409, 'LAST_ADMIN', result.message);
    }

    logEvent('info', 'team.member.role_changed', { requestId, teamId: auth.teamId, role });
    return jsonOk({ members: result.members, member: { userId: id, role } });
  });
}

/** DELETE /api/teams/members/[id] — remove a member (ADMIN only; the last admin is refused). */
export async function DELETE(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;
    if (auth.role !== 'ADMIN') return jsonError(403, 'FORBIDDEN', ADMIN_REMOVE_MESSAGE);

    const { id } = await context.params;
    const result = await removeTeamMemberFromTeam(auth.teamId, id);
    if (!result.ok) {
      if (result.code === 'NOT_FOUND') {
        return jsonError(404, 'MEMBER_NOT_FOUND', 'Member not found.');
      }
      return jsonError(409, 'LAST_ADMIN', result.message);
    }

    const response = jsonOk({ members: result.members, removedUserId: id });
    if (id === auth.user.id) {
      // An admin removing themselves through this endpoint = leaving the team.
      const remaining = await listMemberships(auth.user.id);
      const next = remaining[0];
      if (next) setTeamCookie(response, next.teamId);
      else clearTeamCookie(response);
    }
    logEvent('info', 'team.member.removed', { requestId, teamId: auth.teamId });
    return response;
  });
}
