import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, rejectCsrf, withApi } from '@/server/http';
import { getProjectAccess, setProjectArchived } from '@/server/projects';

export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string }>;
}

/** POST /api/projects/[id]/pulihkan — pulihkan proyek dari arsip (khusus ADMIN). */
export async function POST(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const access = await getProjectAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Proyek tidak ditemukan.');
    if (access.membership.role !== 'ADMIN') {
      return jsonError(403, 'FORBIDDEN', 'Hanya admin tim yang dapat memulihkan proyek.');
    }

    const result = await setProjectArchived(id, access.project.teamId, false);
    if (!result.ok) return jsonError(404, 'NOT_FOUND', 'Proyek tidak ditemukan.');
    return jsonOk({ project: result.project });
  });
}
