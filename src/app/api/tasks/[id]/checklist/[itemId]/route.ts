import { validateChecklistUpdate } from '@/domain/checklist';
import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, readJsonBody, rejectCsrf, withApi } from '@/server/http';
import { deleteChecklistItem, updateChecklistItem } from '@/server/checklists';
import { getTaskAccess } from '@/server/tasks';

export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string; itemId: string }>;
}

const ARCHIVED_MESSAGE = 'Proyek diarsipkan dan hanya dapat dibaca.';
const ITEM_NOT_FOUND_MESSAGE = 'Item checklist tidak ditemukan.';

/** PATCH /api/tasks/[id]/checklist/[itemId] — centang/batalkan atau ubah teks item. */
export async function PATCH(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id, itemId } = await context.params;
    const access = await getTaskAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Tugas tidak ditemukan.');
    if (access.task.project.archivedAt !== null) {
      return jsonError(409, 'PROJECT_ARCHIVED', ARCHIVED_MESSAGE);
    }

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Permintaan tidak valid.');

    const parsed = validateChecklistUpdate(body);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Periksa kembali data checklist Anda.', {
        fields: parsed.fields,
      });
    }

    const result = await updateChecklistItem(id, itemId, parsed.value);
    if (!result.ok) return jsonError(404, 'NOT_FOUND', ITEM_NOT_FOUND_MESSAGE);
    return jsonOk(result.data);
  });
}

/** DELETE /api/tasks/[id]/checklist/[itemId] — hapus item tanpa menghapus tugas. */
export async function DELETE(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id, itemId } = await context.params;
    const access = await getTaskAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Tugas tidak ditemukan.');
    if (access.task.project.archivedAt !== null) {
      return jsonError(409, 'PROJECT_ARCHIVED', ARCHIVED_MESSAGE);
    }

    const result = await deleteChecklistItem(id, itemId);
    if (!result.ok) return jsonError(404, 'NOT_FOUND', ITEM_NOT_FOUND_MESSAGE);
    return jsonOk(result.data);
  });
}
