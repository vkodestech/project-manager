import { validateTaskMove } from '@/domain/tasks';
import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, readJsonBody, rejectCsrf, withApi } from '@/server/http';
import { getTaskAccess, moveTask } from '@/server/tasks';

export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string }>;
}

const VERSION_CONFLICT_MESSAGE =
  'Papan sudah diperbarui oleh pengguna lain. Data terbaru telah dimuat ulang; silakan coba lagi.';

/** POST /api/tasks/[id]/pindah — pindah status/posisi dengan kontrol versi (409 bila basi). */
export async function POST(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const access = await getTaskAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Tugas tidak ditemukan.');
    if (access.task.project.archivedAt !== null) {
      return jsonError(409, 'PROJECT_ARCHIVED', 'Proyek diarsipkan dan hanya dapat dibaca.');
    }

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Permintaan tidak valid.');

    const parsed = validateTaskMove(body);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Periksa kembali data perpindahan tugas.', {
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
      return jsonError(404, 'NOT_FOUND', 'Tugas tidak ditemukan.');
    }
    return jsonOk({ task: result.task });
  });
}
