import { validateTaskMove } from '@/domain/tasks';
import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, readJsonBody, rejectCsrf, withApi } from '@/server/http';
import { getTaskAccess, moveTask } from '@/server/tasks';

export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string }>;
}

const VERSION_CONFLICT_MESSAGE =
  'The board was updated by another user. The latest data has been reloaded; please try again.';

/** POST /api/tasks/[id]/move — move status/position with version control (409 when stale). */
export async function POST(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const access = await getTaskAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Task not found.');
    if (access.task.project.archivedAt !== null) {
      return jsonError(409, 'PROJECT_ARCHIVED', 'The project is archived and read-only.');
    }

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Invalid request.');

    const parsed = validateTaskMove(body);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Check the task move data again.', {
        fields: parsed.fields,
      });
    }

    const result = await moveTask(
      id,
      { id: access.task.project.id, teamId: access.task.project.teamId },
      parsed.value,
    );
    if (!result.ok) {
      if (result.code === 'VERSION_CONFLICT') {
        return jsonError(409, 'VERSION_CONFLICT', VERSION_CONFLICT_MESSAGE);
      }
      return jsonError(404, 'NOT_FOUND', 'Task not found.');
    }
    return jsonOk({ task: result.task });
  });
}
