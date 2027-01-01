import { validateProjectCreate } from '@/domain/projects';
import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, readJsonBody, rejectCsrf, withApi } from '@/server/http';
import { createProject, listProjects } from '@/server/projects';

export const runtime = 'nodejs';

const DUPLICATE_NAME_MESSAGE = 'Nama proyek sudah dipakai di tim ini.';

/** GET /api/projects — daftar proyek tim aktif (?arsip=1 untuk arsip, khusus ADMIN). */
export async function GET(request: Request): Promise<Response> {
  return withApi(request, async () => {
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const archived = new URL(request.url).searchParams.get('arsip') === '1';
    if (archived && auth.role !== 'ADMIN') {
      return jsonError(403, 'FORBIDDEN', 'Hanya admin tim yang dapat melihat proyek arsip.');
    }

    const projects = await listProjects(auth.teamId, { archived });
    return jsonOk({
      teamId: auth.teamId,
      role: auth.role,
      projects,
    });
  });
}

/** POST /api/projects — buat proyek baru (khusus ADMIN tim aktif). */
export async function POST(request: Request): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;
    if (auth.role !== 'ADMIN') {
      return jsonError(403, 'FORBIDDEN', 'Hanya admin tim yang dapat membuat proyek.');
    }

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Permintaan tidak valid.');

    const parsed = validateProjectCreate(body);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Periksa kembali data proyek Anda.', {
        fields: parsed.fields,
      });
    }

    const result = await createProject(auth.teamId, auth.user.id, parsed.value);
    if (!result.ok) {
      return jsonError(409, 'PROJECT_NAME_TAKEN', DUPLICATE_NAME_MESSAGE, {
        fields: { name: DUPLICATE_NAME_MESSAGE },
      });
    }
    return jsonOk({ project: result.project }, 201);
  });
}
