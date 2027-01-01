import { validateProjectUpdate } from '@/domain/projects';
import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, readJsonBody, rejectCsrf, withApi } from '@/server/http';
import { getProjectAccess, getProjectDetail, updateProject } from '@/server/projects';

export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string }>;
}

const DUPLICATE_NAME_MESSAGE = 'Nama proyek sudah dipakai di tim ini.';

/** GET /api/projects/[id] — detail proyek (anggota tim; arsip hanya ADMIN). */
export async function GET(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async () => {
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const access = await getProjectAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Proyek tidak ditemukan.');

    const project = await getProjectDetail(id);
    if (!project) return jsonError(404, 'NOT_FOUND', 'Proyek tidak ditemukan.');
    return jsonOk({ project, role: access.membership.role });
  });
}

/** PATCH /api/projects/[id] — ubah nama/deskripsi proyek (khusus ADMIN, proyek aktif). */
export async function PATCH(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const access = await getProjectAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Proyek tidak ditemukan.');
    if (access.membership.role !== 'ADMIN') {
      return jsonError(403, 'FORBIDDEN', 'Hanya admin tim yang dapat mengubah proyek.');
    }
    if (access.project.archivedAt !== null) {
      return jsonError(409, 'PROJECT_ARCHIVED', 'Proyek diarsipkan dan hanya dapat dibaca.');
    }

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Permintaan tidak valid.');

    const parsed = validateProjectUpdate(body);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Periksa kembali data proyek Anda.', {
        fields: parsed.fields,
      });
    }

    const result = await updateProject(id, access.project.teamId, parsed.value);
    if (!result.ok) {
      if (result.code === 'DUPLICATE_NAME') {
        return jsonError(409, 'PROJECT_NAME_TAKEN', DUPLICATE_NAME_MESSAGE, {
          fields: { name: DUPLICATE_NAME_MESSAGE },
        });
      }
      return jsonError(404, 'NOT_FOUND', 'Proyek tidak ditemukan.');
    }
    return jsonOk({ project: result.project });
  });
}
