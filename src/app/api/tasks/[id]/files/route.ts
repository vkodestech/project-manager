import { TASK_FILE_LIMIT_MESSAGE } from '@/domain/task-file';
import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, rejectCsrf, withApi } from '@/server/http';
import { readTaskBody, taskFileError } from '@/server/task-body';
import { createTaskFiles, listTaskFiles } from '@/server/task-files';
import { getTaskAccess } from '@/server/tasks';

interface RouteContext {
  readonly params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  return withApi(request, async () => {
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;
    const { id } = await context.params;
    const access = await getTaskAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Task not found.');
    return jsonOk({ files: await listTaskFiles(id) });
  });
}

export async function POST(request: Request, context: RouteContext) {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;
    const { id } = await context.params;
    const access = await getTaskAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Task not found.');
    if (access.task.project.archivedAt) {
      return jsonError(409, 'PROJECT_ARCHIVED', 'The project is archived and read-only.');
    }
    const input = await readTaskBody(request, true);
    if (!input.ok) return input.response;
    const result = await createTaskFiles(id, auth.teamId, input.files);
    if (!result.ok) {
      if (result.code === 'FILE_LIMIT') return taskFileError(TASK_FILE_LIMIT_MESSAGE);
      return jsonError(404, 'NOT_FOUND', 'Task not found.');
    }
    return jsonOk({ files: result.files }, 201);
  });
}
