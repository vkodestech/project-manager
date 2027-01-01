import { validateCommentCreate } from '@/domain/comments';
import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, readJsonBody, rejectCsrf, withApi } from '@/server/http';
import { createComment, listComments } from '@/server/comments';
import { getTaskAccess } from '@/server/tasks';

export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string }>;
}

const ARCHIVED_MESSAGE = 'Proyek diarsipkan dan hanya dapat dibaca.';

/** GET /api/tasks/[id]/comments — daftar komentar tugas, kronologis. */
export async function GET(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async () => {
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const access = await getTaskAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Tugas tidak ditemukan.');

    const comments = await listComments(id, { userId: auth.user.id, role: auth.role });
    return jsonOk({ comments });
  });
}

/** POST /api/tasks/[id]/comments — tulis komentar (ADMIN & MEMBER, proyek aktif). */
export async function POST(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const access = await getTaskAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Tugas tidak ditemukan.');
    if (access.task.project.archivedAt !== null) {
      return jsonError(409, 'PROJECT_ARCHIVED', ARCHIVED_MESSAGE);
    }

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Permintaan tidak valid.');

    const parsed = validateCommentCreate(body);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Periksa kembali komentar Anda.', {
        fields: parsed.fields,
      });
    }

    const comment = await createComment(id, auth.user.id, parsed.value.body, {
      userId: auth.user.id,
      role: auth.role,
    });
    if (!comment) return jsonError(404, 'NOT_FOUND', 'Tugas tidak ditemukan.');
    return jsonOk({ comment }, 201);
  });
}
