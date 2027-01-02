import { requireApiTeam } from '@/server/api-auth';
import { fileResponse } from '@/server/file-response';
import { isSameOriginRequest, jsonError, jsonOk, rejectCsrf, withApi } from '@/server/http';
import { deleteTaskFile, getTaskFile } from '@/server/task-files';
import { getTaskAccess } from '@/server/tasks';

interface RouteContext {
  readonly params: Promise<{ id: string; fileId: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  return withApi(request, async () => {
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;
    const { id, fileId } = await context.params;
    const access = await getTaskAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Task not found.');
    const file = await getTaskFile(id, fileId);
    if (!file) return jsonError(404, 'NOT_FOUND', 'Attachment not found.');
    return fileResponse(request, file);
  });
}

export async function DELETE(request: Request, context: RouteContext) {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;
    const { id, fileId } = await context.params;
    const access = await getTaskAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Task not found.');
    if (access.task.project.archivedAt) {
      return jsonError(409, 'PROJECT_ARCHIVED', 'The project is archived and read-only.');
    }
    if (!(await deleteTaskFile(id, fileId))) return jsonError(404, 'NOT_FOUND', 'Attachment not found.');
    return jsonOk({ ok: true });
  });
}
