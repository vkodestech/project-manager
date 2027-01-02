import { validateDivisionCreate } from '@/domain/divisions';
import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, readJsonBody, rejectCsrf, withApi } from '@/server/http';
import { createDivision, listDivisions } from '@/server/divisions';

export const runtime = 'nodejs';

const ADMIN_CREATE_MESSAGE = 'Only team admins can manage divisions.';
const DUPLICATE_NAME_MESSAGE = 'This division name is already used in this team.';

/** GET /api/divisions — divisions of the active team (all members). */
export async function GET(request: Request): Promise<Response> {
  return withApi(request, async () => {
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const divisions = await listDivisions(auth.teamId);
    return jsonOk({ teamId: auth.teamId, role: auth.role, divisions });
  });
}

/** POST /api/divisions — create a division (active team ADMIN only). */
export async function POST(request: Request): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;
    if (auth.role !== 'ADMIN') {
      return jsonError(403, 'FORBIDDEN', ADMIN_CREATE_MESSAGE);
    }

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Invalid request.');

    const parsed = validateDivisionCreate(body);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Check your division data again.', {
        fields: parsed.fields,
      });
    }

    const result = await createDivision(auth.teamId, parsed.value);
    if (!result.ok) {
      return jsonError(409, 'DIVISION_NAME_TAKEN', DUPLICATE_NAME_MESSAGE, {
        fields: { name: DUPLICATE_NAME_MESSAGE },
      });
    }
    return jsonOk({ division: result.division }, 201);
  });
}
