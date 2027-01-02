import { validateCommentCreate } from '@/domain/comments';
import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, readJsonBody, rejectCsrf, withApi } from '@/server/http';
import { createComment, listComments } from '@/server/comments';
import { getTaskAccess } from '@/server/tasks';

export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string }>;
}

const ARCHIVED_MESSAGE = 'The project is archived and read-only.';

/** GET /api/tasks/[id]/comments — task comments, in chronological order. */
export async function GET(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async () => {
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const access = await getTaskAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Task not found.');

    const comments = await listComments(id, { userId: auth.user.id, role: auth.role });
    return jsonOk({ comments });
  });
}

/** POST /api/tasks/[id]/comments — write a comment (ADMIN & MEMBER, active project). */
export async function POST(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const access = await getTaskAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Task not found.');
    if (access.task.project.archivedAt !== null) {
      return jsonError(409, 'PROJECT_ARCHIVED', ARCHIVED_MESSAGE);
    }

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Invalid request.');

    const parsed = validateCommentCreate(body);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Check your comment again.', {
        fields: parsed.fields,
      });
    }

    const comment = await createComment(id, auth.user.id, parsed.value.body, {
      userId: auth.user.id,
      role: auth.role,
    });
    if (!comment) return jsonError(404, 'NOT_FOUND', 'Task not found.');
    return jsonOk({ comment }, 201);
  });
}
