import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, rejectCsrf, withApi } from '@/server/http';
import { deleteComment } from '@/server/comments';
import { getTaskAccess } from '@/server/tasks';

export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string; commentId: string }>;
}

const ARCHIVED_MESSAGE = 'The project is archived and read-only.';

/**
 * DELETE /api/tasks/[id]/comments/[commentId] — delete a comment.
 * ADMIN can delete anyone's comment; MEMBER only their own.
 */
export async function DELETE(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id, commentId } = await context.params;
    const access = await getTaskAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Task not found.');
    if (access.task.project.archivedAt !== null) {
      return jsonError(409, 'PROJECT_ARCHIVED', ARCHIVED_MESSAGE);
    }

    const result = await deleteComment(id, commentId, {
      userId: auth.user.id,
      role: auth.role,
    });
    if (!result.ok) {
      if (result.code === 'FORBIDDEN') {
        return jsonError(403, 'FORBIDDEN', 'You can only delete your own comments.');
      }
      return jsonError(404, 'NOT_FOUND', 'Comment not found.');
    }
    return jsonOk({ ok: true });
  });
}
