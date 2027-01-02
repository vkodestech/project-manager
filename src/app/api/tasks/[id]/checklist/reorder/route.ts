import { validateChecklistReorder } from '@/domain/checklist';
import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, readJsonBody, rejectCsrf, withApi } from '@/server/http';
import { reorderChecklistItems } from '@/server/checklists';
import { getTaskAccess } from '@/server/tasks';

export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string }>;
}

const MISMATCH_MESSAGE =
  'The checklist changed elsewhere. The latest list has been reloaded; please try again.';

/** POST /api/tasks/[id]/checklist/reorder — save the new order of all items. */
export async function POST(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const access = await getTaskAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Task not found.');
    if (access.task.project.archivedAt !== null) {
      return jsonError(409, 'PROJECT_ARCHIVED', 'The project is archived and read-only.');
    }

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Invalid request.');

    const parsed = validateChecklistReorder(body);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Check your checklist order again.', {
        fields: parsed.fields,
      });
    }

    const result = await reorderChecklistItems(id, parsed.value.ids);
    if (!result.ok) {
      if (result.code === 'ITEMS_MISMATCH') {
        return jsonError(409, 'CHECKLIST_CHANGED', MISMATCH_MESSAGE);
      }
      return jsonError(404, 'NOT_FOUND', 'Task not found.');
    }
    return jsonOk(result.data);
  });
}
