import { checklistSummary, validateChecklistCreate } from '@/domain/checklist';
import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, readJsonBody, rejectCsrf, withApi } from '@/server/http';
import { createChecklistItem, listChecklistItems } from '@/server/checklists';
import { getTaskAccess } from '@/server/tasks';

export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string }>;
}

/** GET /api/tasks/[id]/checklist — daftar item checklist terurut beserta ringkasannya. */
export async function GET(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async () => {
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const access = await getTaskAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Tugas tidak ditemukan.');

    const items = await listChecklistItems(id);
    return jsonOk({ items, summary: checklistSummary(items) });
  });
}

/** POST /api/tasks/[id]/checklist — tambah item checklist (ADMIN & MEMBER, proyek aktif). */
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

    const parsed = validateChecklistCreate(body);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Periksa kembali data checklist Anda.', {
        fields: parsed.fields,
      });
    }

    const result = await createChecklistItem(id, parsed.value.content);
    if (!result.ok) return jsonError(404, 'NOT_FOUND', 'Tugas tidak ditemukan.');
    return jsonOk(result.data, 201);
  });
}
