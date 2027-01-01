import { validateTaskUpdate } from '@/domain/tasks';
import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, readJsonBody, rejectCsrf, withApi } from '@/server/http';
import { deleteTask, getTaskAccess, updateTask } from '@/server/tasks';

export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string }>;
}

const ASSIGNEE_MESSAGE = 'Penanggung jawab harus anggota tim ini.';

/** PATCH /api/tasks/[id] — ubah detail tugas (judul, deskripsi, prioritas, assignee, tenggat). */
export async function PATCH(request: Request, context: RouteContext): Promise<Response> {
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

    const parsed = validateTaskUpdate(body);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Periksa kembali data tugas Anda.', {
        fields: parsed.fields,
      });
    }

    const result = await updateTask(
      id,
      { id: access.task.project.id, teamId: access.task.project.teamId },
      parsed.value,
    );
    if (!result.ok) {
      if (result.code === 'ASSIGNEE_NOT_MEMBER') {
        return jsonError(422, 'VALIDATION_ERROR', 'Periksa kembali data tugas Anda.', {
          fields: { assigneeId: ASSIGNEE_MESSAGE },
        });
      }
      return jsonError(404, 'NOT_FOUND', 'Tugas tidak ditemukan.');
    }
    return jsonOk({ task: result.task });
  });
}

/** DELETE /api/tasks/[id] — hapus tugas beserta checklist & komentarnya. */
export async function DELETE(request: Request, context: RouteContext): Promise<Response> {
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

    const result = await deleteTask(id, {
      id: access.task.project.id,
      teamId: access.task.project.teamId,
    });
    if (!result.ok) return jsonError(404, 'NOT_FOUND', 'Tugas tidak ditemukan.');
    return jsonOk({ ok: true, id: result.id });
  });
}
