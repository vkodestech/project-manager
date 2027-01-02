import { validateTaskCreate } from '@/domain/tasks';
import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, rejectCsrf, withApi } from '@/server/http';
import { readTaskBody } from '@/server/task-body';
import { getProjectAccess } from '@/server/projects';
import { createTask, listBoardTasks } from '@/server/tasks';

export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string }>;
}

const ASSIGNEE_MESSAGE = 'The assignee must be a member of this team.';

/** GET /api/projects/[id]/tasks — latest task list for reloading the board. */
export async function GET(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async () => {
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const access = await getProjectAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Project not found.');

    const tasks = await listBoardTasks(access.project.id, access.project.teamId);
    return jsonOk({ tasks });
  });
}

/** POST /api/projects/[id]/tasks — add a task to an active project (ADMIN & MEMBER). */
export async function POST(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const access = await getProjectAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Project not found.');
    if (access.project.archivedAt !== null) {
      return jsonError(409, 'PROJECT_ARCHIVED', 'The project is archived and read-only.');
    }

    const input = await readTaskBody(request);
    if (!input.ok) return input.response;

    const parsed = validateTaskCreate(input.body);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Check your task data again.', {
        fields: parsed.fields,
      });
    }

    const result = await createTask(
      { id: access.project.id, teamId: access.project.teamId },
      auth.user.id,
      parsed.value,
      input.files,
    );
    if (!result.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Check your task data again.', {
        fields: { assigneeId: ASSIGNEE_MESSAGE },
      });
    }
    return jsonOk({ task: result.task }, 201);
  });
}
