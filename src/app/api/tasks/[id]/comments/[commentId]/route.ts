import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, rejectCsrf, withApi } from '@/server/http';
import { deleteComment } from '@/server/comments';
import { getTaskAccess } from '@/server/tasks';

export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string; commentId: string }>;
}

const ARCHIVED_MESSAGE = 'Proyek diarsipkan dan hanya dapat dibaca.';

/**
 * DELETE /api/tasks/[id]/comments/[commentId] — hapus komentar.
 * ADMIN boleh menghapus komentar siapa pun; MEMBER hanya komentarnya sendiri.
 */
export async function DELETE(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id, commentId } = await context.params;
    const access = await getTaskAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Tugas tidak ditemukan.');
    if (access.task.project.archivedAt !== null) {
      return jsonError(409, 'PROJECT_ARCHIVED', ARCHIVED_MESSAGE);
    }

    const result = await deleteComment(id, commentId, {
      userId: auth.user.id,
      role: auth.role,
    });
    if (!result.ok) {
      if (result.code === 'FORBIDDEN') {
        return jsonError(403, 'FORBIDDEN', 'Anda hanya dapat menghapus komentar sendiri.');
      }
      return jsonError(404, 'NOT_FOUND', 'Komentar tidak ditemukan.');
    }
    return jsonOk({ ok: true });
  });
}
