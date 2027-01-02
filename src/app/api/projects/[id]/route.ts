import { validateProjectUpdate } from '@/domain/projects';
import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, readJsonBody, rejectCsrf, withApi } from '@/server/http';
import { getProjectAccess, getProjectDetail, updateProject } from '@/server/projects';

export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string }>;
}

const DUPLICATE_NAME_MESSAGE = 'This project name is already used in this team.';

/** GET /api/projects/[id] — project details (team members; archive ADMIN only). */
export async function GET(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async () => {
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const access = await getProjectAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Project not found.');

    const project = await getProjectDetail(id);
    if (!project) return jsonError(404, 'NOT_FOUND', 'Project not found.');
    return jsonOk({ project, role: access.membership.role });
  });
}

/** PATCH /api/projects/[id] — update project name/description/status (ADMIN only, active project). */
export async function PATCH(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const access = await getProjectAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Project not found.');
    if (access.membership.role !== 'ADMIN') {
      return jsonError(403, 'FORBIDDEN', 'Only team admins can update projects.');
    }
    if (access.project.archivedAt !== null) {
      return jsonError(409, 'PROJECT_ARCHIVED', 'The project is archived and read-only.');
    }

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Invalid request.');

    const parsed = validateProjectUpdate(body);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Check your project data again.', {
        fields: parsed.fields,
      });
    }

    const result = await updateProject(id, access.project.teamId, parsed.value);
    if (!result.ok) {
      if (result.code === 'DUPLICATE_NAME') {
        return jsonError(409, 'PROJECT_NAME_TAKEN', DUPLICATE_NAME_MESSAGE, {
          fields: { name: DUPLICATE_NAME_MESSAGE },
        });
      }
      if (result.code === 'DIVISION_NOT_FOUND') {
        const message = 'The selected division does not exist in this team.';
        return jsonError(422, 'VALIDATION_ERROR', message, {
          fields: { divisionId: message },
        });
      }
      return jsonError(404, 'NOT_FOUND', 'Project not found.');
    }
    return jsonOk({ project: result.project });
  });
}
