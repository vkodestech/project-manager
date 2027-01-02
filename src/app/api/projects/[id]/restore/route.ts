import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, rejectCsrf, withApi } from '@/server/http';
import { getProjectAccess, setProjectArchived } from '@/server/projects';

export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string }>;
}

/** POST /api/projects/[id]/restore — restore a project from the archive (ADMIN only). */
export async function POST(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const access = await getProjectAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Project not found.');
    if (access.membership.role !== 'ADMIN') {
      return jsonError(403, 'FORBIDDEN', 'Only team admins can restore projects.');
    }

    const result = await setProjectArchived(id, access.project.teamId, false);
    if (!result.ok) return jsonError(404, 'NOT_FOUND', 'Project not found.');
    return jsonOk({ project: result.project });
  });
}
