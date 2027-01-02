import { fileResponse } from '@/server/file-response';
import { requireApiTeam } from '@/server/api-auth';
import {
  isSameOriginRequest,
  jsonError,
  jsonOk,
  rejectCsrf,
  withApi,
} from '@/server/http';
import {
  deleteProjectFile,
  getProjectAccess,
  getProjectFile,
} from '@/server/projects';

export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string; fileId: string }>;
}

/** GET /api/projects/[id]/files/[fileId] — serve a project image file (team members). */
export async function GET(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async () => {
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id, fileId } = await context.params;
    const access = await getProjectAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Project not found.');

    const file = await getProjectFile(access.project.id, fileId);
    if (!file) return jsonError(404, 'NOT_FOUND', 'Project file not found.');

    return fileResponse(request, file);
  });
}

/** DELETE /api/projects/[id]/files/[fileId] — delete an image file (all members, active project). */
export async function DELETE(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id, fileId } = await context.params;
    const access = await getProjectAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Project not found.');
    if (access.project.archivedAt !== null) {
      return jsonError(409, 'PROJECT_ARCHIVED', 'The project is archived and read-only.');
    }

    const result = await deleteProjectFile(access.project.id, access.project.teamId, fileId);
    if (!result.ok) return jsonError(404, 'NOT_FOUND', 'Project file not found.');
    return jsonOk({ ok: true });
  });
}
