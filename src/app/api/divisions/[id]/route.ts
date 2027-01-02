import { validateDivisionUpdate } from '@/domain/divisions';
import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, readJsonBody, rejectCsrf, withApi } from '@/server/http';
import { deleteDivision, updateDivision } from '@/server/divisions';

export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string }>;
}

const ADMIN_MANAGE_MESSAGE = 'Only team admins can manage divisions.';
const DUPLICATE_NAME_MESSAGE = 'This division name is already used in this team.';

/** PATCH /api/divisions/[id] — rename/update description (ADMIN only). */
export async function PATCH(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;
    if (auth.role !== 'ADMIN') {
      return jsonError(403, 'FORBIDDEN', ADMIN_MANAGE_MESSAGE);
    }

    const { id } = await context.params;
    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Invalid request.');

    const parsed = validateDivisionUpdate(body);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Check your division data again.', {
        fields: parsed.fields,
      });
    }

    const result = await updateDivision(id, auth.teamId, parsed.value);
    if (!result.ok) {
      if (result.code === 'DUPLICATE_NAME') {
        return jsonError(409, 'DIVISION_NAME_TAKEN', DUPLICATE_NAME_MESSAGE, {
          fields: { name: DUPLICATE_NAME_MESSAGE },
        });
      }
      return jsonError(404, 'NOT_FOUND', 'Division not found.');
    }
    return jsonOk({ division: result.division });
  });
}

/** DELETE /api/divisions/[id] — delete a division; assignments become unassigned (ADMIN only). */
export async function DELETE(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;
    if (auth.role !== 'ADMIN') {
      return jsonError(403, 'FORBIDDEN', ADMIN_MANAGE_MESSAGE);
    }

    const { id } = await context.params;
    const result = await deleteDivision(id, auth.teamId);
    if (!result.ok) return jsonError(404, 'NOT_FOUND', 'Division not found.');
    return jsonOk({ ok: true, id: result.id });
  });
}
