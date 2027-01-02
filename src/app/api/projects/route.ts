import { isProjectStatus, validateProjectCreate, type ProjectStatus } from '@/domain/projects';
import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, readJsonBody, rejectCsrf, withApi } from '@/server/http';
import { createProject, listProjects } from '@/server/projects';

export const runtime = 'nodejs';

const DUPLICATE_NAME_MESSAGE = 'This project name is already used in this team.';

/** GET /api/projects — list active team projects (?archived=1 for archive, ADMIN only; ?status= filters by status). */
export async function GET(request: Request): Promise<Response> {
  return withApi(request, async () => {
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const searchParams = new URL(request.url).searchParams;
    const archived = searchParams.get('archived') === '1';
    if (archived && auth.role !== 'ADMIN') {
      return jsonError(403, 'FORBIDDEN', 'Only team admins can view archived projects.');
    }

    const rawStatus = searchParams.get('status');
    let status: ProjectStatus | undefined;
    if (rawStatus !== null && rawStatus.trim() !== '') {
      if (!isProjectStatus(rawStatus)) {
        return jsonError(422, 'VALIDATION_ERROR', 'Unknown project status.', {
          fields: { status: 'Unknown project status.' },
        });
      }
      status = rawStatus;
    }

    const projects = await listProjects(auth.teamId, {
      archived,
      ...(status ? { status } : {}),
    });
    return jsonOk({
      teamId: auth.teamId,
      role: auth.role,
      projects,
    });
  });
}

/** POST /api/projects — create a new project (active team ADMIN only). */
export async function POST(request: Request): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;
    if (auth.role !== 'ADMIN') {
      return jsonError(403, 'FORBIDDEN', 'Only team admins can create projects.');
    }

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Invalid request.');

    const parsed = validateProjectCreate(body);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Check your project data again.', {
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
