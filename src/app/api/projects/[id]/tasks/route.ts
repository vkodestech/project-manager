import { validateTaskCreate } from '@/domain/tasks';
import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, readJsonBody, rejectCsrf, withApi } from '@/server/http';
import { getProjectAccess } from '@/server/projects';
import { createTask, listBoardTasks } from '@/server/tasks';

export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string }>;
}

const ASSIGNEE_MESSAGE = 'Penanggung jawab harus anggota tim ini.';

/** GET /api/projects/[id]/tasks — daftar tugas terbaru untuk memuat ulang papan. */
export async function GET(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async () => {
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const access = await getProjectAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Proyek tidak ditemukan.');

    const tasks = await listBoardTasks(access.project.id, access.project.teamId);
    return jsonOk({ tasks });
  });
}

/** POST /api/projects/[id]/tasks — tambah tugas ke proyek aktif (ADMIN & MEMBER). */
export async function POST(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const access = await getProjectAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Proyek tidak ditemukan.');
    if (access.project.archivedAt !== null) {
      return jsonError(409, 'PROJECT_ARCHIVED', 'Proyek diarsipkan dan hanya dapat dibaca.');
    }

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Permintaan tidak valid.');

    const parsed = validateTaskCreate(body);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Periksa kembali data tugas Anda.', {
        fields: parsed.fields,
      });
    }

    const result = await createTask(
      { id: access.project.id, teamId: access.project.teamId },
      auth.user.id,
      parsed.value,
    );
    if (!result.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Periksa kembali data tugas Anda.', {
        fields: { assigneeId: ASSIGNEE_MESSAGE },
      });
    }
    return jsonOk({ task: result.task }, 201);
  });
}
