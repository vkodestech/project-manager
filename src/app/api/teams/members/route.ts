import { validateTeamMemberCreate } from '@/domain/teams';
import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, readJsonBody, rejectCsrf, withApi } from '@/server/http';
import { logEvent } from '@/server/logger';
import { addTeamMemberDirectly } from '@/server/team-members';

export const runtime = 'nodejs';

const ADMIN_ADD_MESSAGE = 'Only team admins can add members.';

/** POST /api/teams/members — add a member directly with name, email, password (ADMIN only). */
export async function POST(request: Request): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;
    if (auth.role !== 'ADMIN') return jsonError(403, 'FORBIDDEN', ADMIN_ADD_MESSAGE);

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Invalid request.');

    const parsed = validateTeamMemberCreate(body);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Check the member data again.', {
        fields: parsed.fields,
      });
    }

    const result = await addTeamMemberDirectly({
      teamId: auth.teamId,
      name: parsed.value.name,
      email: parsed.value.email,
      password: parsed.value.password,
      role: parsed.value.role,
      divisionId: parsed.value.divisionId,
    });
    if (!result.ok) {
      if (result.code === 'TEAM_NOT_FOUND') {
        return jsonError(404, 'TEAM_NOT_FOUND', result.message);
      }
      if (result.code === 'DIVISION_NOT_FOUND') {
        return jsonError(422, 'VALIDATION_ERROR', result.message, {
          fields: { divisionId: result.message },
        });
      }
      return jsonError(409, result.code, result.message, {
        fields: { email: result.message },
      });
    }

    logEvent('info', 'team.member.added', {
      requestId,
      teamId: auth.teamId,
      role: parsed.value.role,
    });
    return jsonOk({ member: result.member }, 201);
  });
}
