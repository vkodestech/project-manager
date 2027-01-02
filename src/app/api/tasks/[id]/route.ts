import {
  utcDateToDateOnly,
  validateTaskSchedule,
  validateTaskUpdate,
} from '@/domain/tasks';
import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, rejectCsrf, withApi } from '@/server/http';
import { readTaskBody, taskFileError } from '@/server/task-body';
import { TASK_FILE_LIMIT_MESSAGE } from '@/domain/task-file';
import { deleteTask, getTaskAccess, updateTask } from '@/server/tasks';

export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string }>;
}

const ASSIGNEE_MESSAGE = 'The assignee must be a member of this team.';

/** PATCH /api/tasks/[id] — update task details (title, description, priority, assignee, due date). */
export async function PATCH(request: Request, context: RouteContext): Promise<Response> {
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

    const input = await readTaskBody(request);
    if (!input.ok) return input.response;

    const parsed = validateTaskUpdate(input.body);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Check your task data again.', {
        fields: parsed.fields,
      });
    }

    const existingDueDate = access.task.dueDate ? utcDateToDateOnly(access.task.dueDate) : null;
    const existingDeadline = access.task.deadline ? utcDateToDateOnly(access.task.deadline) : null;
    const mergedDueDate =
      parsed.value.dueDate !== undefined ? parsed.value.dueDate : existingDueDate;
    const mergedDeadline =
      parsed.value.deadline !== undefined ? parsed.value.deadline : existingDeadline;
    const scheduleError = validateTaskSchedule(mergedDueDate, mergedDeadline);
    if (scheduleError) {
      return jsonError(422, 'VALIDATION_ERROR', 'Check your task data again.', {
        fields: scheduleError,
      });
    }

    const result = await updateTask(
      id,
      { id: access.task.project.id, teamId: access.task.project.teamId },
      parsed.value,
      input.files,
    );
    if (!result.ok) {
      if (result.code === 'FILE_LIMIT') return taskFileError(TASK_FILE_LIMIT_MESSAGE);
      if (result.code === 'ASSIGNEE_NOT_MEMBER') {
        return jsonError(422, 'VALIDATION_ERROR', 'Check your task data again.', {
          fields: { assigneeId: ASSIGNEE_MESSAGE },
        });
      }
      return jsonError(404, 'NOT_FOUND', 'Task not found.');
    }
    return jsonOk({ task: result.task });
  });
}

/** DELETE /api/tasks/[id] — delete a task along with its checklist, comments, and attachments. */
export async function DELETE(request: Request, context: RouteContext): Promise<Response> {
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

    const result = await deleteTask(id, {
      id: access.task.project.id,
      teamId: access.task.project.teamId,
    });
    if (!result.ok) return jsonError(404, 'NOT_FOUND', 'Task not found.');
    return jsonOk({ ok: true, id: result.id });
  });
}
