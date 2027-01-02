import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import type { TeamMembership, TeamRole } from '@/domain/authz';
import {
  buildColumns,
  dateOnlyToUtcDate,
  nextPosition,
  planTaskMove,
  planTaskRemoval,
  taskDelayInfo,
  todayDateOnly,
  utcDateToDateOnly,
  type TaskCreateInput,
  type TaskDelayInfo,
  type TaskMoveInput,
  type TaskPriority,
  type TaskStatus,
  type TaskUpdateInput,
} from '@/domain/tasks';
import { getMembership } from './workspace';
import { appendTaskFiles, type TaskFileInput } from './task-files';

export interface BoardTask {
  readonly id: string;
  readonly title: string;
  readonly description: string | null;
  readonly status: TaskStatus;
  readonly priority: TaskPriority;
  readonly assignee: { readonly id: string; readonly name: string } | null;
  /** Date without time, YYYY-MM-DD, or null. */
  readonly dueDate: string | null;
  /** Date without time, YYYY-MM-DD, or null. */
  readonly deadline: string | null;
  readonly completedAt: string | null;
  readonly delay: TaskDelayInfo;
  readonly position: number;
  readonly version: number;
  readonly fileCount: number;
  readonly checklist: { readonly total: number; readonly done: number };
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface TeamMemberSummary {
  readonly userId: string;
  readonly name: string;
  readonly email: string;
  readonly role: TeamRole;
  readonly divisionId: string | null;
  readonly division: { readonly id: string; readonly name: string } | null;
}

const TASK_SELECT = {
  id: true,
  title: true,
  description: true,
  status: true,
  priority: true,
  dueDate: true,
  deadline: true,
  completedAt: true,
  position: true,
  version: true,
  createdAt: true,
  updatedAt: true,
  assignee: { select: { id: true, name: true } },
  checklistItems: { select: { isDone: true } },
  _count: { select: { files: true } },
} as const;

type TaskRow = Prisma.TaskGetPayload<{ select: typeof TASK_SELECT }>;

function mapTask(row: TaskRow, today: string = todayDateOnly()): BoardTask {
  const dueDate = row.dueDate ? utcDateToDateOnly(row.dueDate) : null;
  const deadline = row.deadline ? utcDateToDateOnly(row.deadline) : null;
  const completedAt = row.completedAt ? row.completedAt.toISOString() : null;
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    assignee: row.assignee,
    dueDate,
    deadline,
    completedAt,
    delay: taskDelayInfo({
      dueDate,
      deadline,
      status: row.status,
      completedAt,
      today,
    }),
    position: row.position,
    version: row.version,
    fileCount: row._count.files,
    checklist: {
      total: row.checklistItems.length,
      done: row.checklistItems.filter((item) => item.isDone).length,
    },
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Per-project transaction advisory lock so all Board order mutations
 * (create, move, delete) run sequentially. Called inside a transaction
 * so the lock is released automatically on commit/rollback.
 */
async function lockBoard(tx: Prisma.TransactionClient, projectId: string): Promise<void> {
  const key = `board:${projectId}`;
  await tx.$queryRaw`SELECT 1::int AS ok FROM (SELECT pg_advisory_xact_lock(hashtext(${key}))) AS _lock`;
}

/** All tasks in one project, ordered by Board column (position then id). */
export async function listBoardTasks(projectId: string, teamId: string): Promise<BoardTask[]> {
  const rows = await prisma.task.findMany({
    where: { projectId, project: { teamId } },
    orderBy: [{ position: 'asc' }, { id: 'asc' }],
    select: TASK_SELECT,
  });
  const today = todayDateOnly();
  return rows.map((row) => mapTask(row, today));
}

/** Team members (ADMIN first, then name) for the assignee picker & Members page. */
export async function listTeamMembers(teamId: string): Promise<TeamMemberSummary[]> {
  const rows = await prisma.teamMembership.findMany({
    where: { teamId },
    select: {
      userId: true,
      role: true,
      divisionId: true,
      division: { select: { id: true, name: true } },
      user: { select: { name: true, email: true } },
    },
  });
  return rows
    .map((row) => ({
      userId: row.userId,
      name: row.user.name,
      email: row.user.email,
      role: row.role,
      divisionId: row.divisionId,
      division: row.division,
    }))
    .sort((a, b) => {
      if (a.role !== b.role) return a.role === 'ADMIN' ? -1 : 1;
      return a.name.localeCompare(b.name, 'en');
    });
}

async function fetchTaskClient(taskId: string, projectId: string): Promise<BoardTask | null> {
  const row = await prisma.task.findFirst({
    where: { id: taskId, projectId },
    select: TASK_SELECT,
  });
  return row ? mapTask(row) : null;
}

/** One task in a project (for the detail page); null when not found. */
export async function getTaskById(taskId: string, projectId: string): Promise<BoardTask | null> {
  return fetchTaskClient(taskId, projectId);
}

export interface TaskAccess {
  readonly task: {
    readonly id: string;
    readonly projectId: string;
    readonly version: number;
    readonly dueDate: Date | null;
    readonly deadline: Date | null;
    readonly project: {
      readonly id: string;
      readonly teamId: string;
      readonly archivedAt: Date | null;
    };
  };
  readonly membership: TeamMembership;
}

/**
 * Load a task + the user's membership in the team owning its project. Null
 * (→ 404) when the task does not exist, the user is not a team member, or the
 * project is archived and the user is not an ADMIN.
 */
export async function getTaskAccess(
  taskId: string,
  userId: string,
  activeTeamId: string,
): Promise<TaskAccess | null> {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: {
      id: true,
      projectId: true,
      version: true,
      dueDate: true,
      deadline: true,
      project: { select: { id: true, teamId: true, archivedAt: true } },
    },
  });
  if (!task) return null;
  if (task.project.teamId !== activeTeamId) return null;
  const membership = await getMembership(userId, task.project.teamId);
  if (!membership) return null;
  if (task.project.archivedAt !== null && membership.role !== 'ADMIN') return null;
  return { task, membership };
}

async function isTeamMember(teamId: string, userId: string): Promise<boolean> {
  const membership = await prisma.teamMembership.findUnique({
    where: { teamId_userId: { teamId, userId } },
    select: { userId: true },
  });
  return membership !== null;
}

export type CreateTaskResult =
  | { readonly ok: true; readonly task: BoardTask }
  | { readonly ok: false; readonly code: 'ASSIGNEE_NOT_MEMBER' };

export async function createTask(
  project: { readonly id: string; readonly teamId: string },
  userId: string,
  input: TaskCreateInput,
  files: TaskFileInput[] = [],
): Promise<CreateTaskResult> {
  if (input.assigneeId !== null && !(await isTeamMember(project.teamId, input.assigneeId))) {
    return { ok: false, code: 'ASSIGNEE_NOT_MEMBER' };
  }

  const created = await prisma.$transaction(
    async (tx) => {
      await lockBoard(tx, project.id);
      const rows = await tx.task.findMany({
        where: { projectId: project.id },
        select: { id: true, status: true, position: true },
      });
      const position = nextPosition(buildColumns(rows), input.status);
      return tx.task.create({
        data: {
          projectId: project.id,
          title: input.title,
          description: input.description,
          status: input.status,
          priority: input.priority,
          assigneeId: input.assigneeId,
          dueDate: input.dueDate ? dateOnlyToUtcDate(input.dueDate) : null,
          deadline: input.deadline ? dateOnlyToUtcDate(input.deadline) : null,
          completedAt: input.status === 'DONE' ? new Date() : null,
          position,
          createdById: userId,
          files: files.length ? { create: files } : undefined,
        },
        select: TASK_SELECT,
      });
    },
    { timeout: 10_000 },
  );

  return { ok: true, task: mapTask(created) };
}

export type UpdateTaskResult =
  | { readonly ok: true; readonly task: BoardTask }
  | { readonly ok: false; readonly code: 'ASSIGNEE_NOT_MEMBER' | 'NOT_FOUND' | 'FILE_LIMIT' };

export async function updateTask(
  taskId: string,
  project: { readonly id: string; readonly teamId: string },
  input: TaskUpdateInput,
  files: TaskFileInput[] = [],
): Promise<UpdateTaskResult> {
  if (
    input.assigneeId !== undefined &&
    input.assigneeId !== null &&
    !(await isTeamMember(project.teamId, input.assigneeId))
  ) {
    return { ok: false, code: 'ASSIGNEE_NOT_MEMBER' };
  }

  const data: Prisma.TaskUncheckedUpdateManyInput = { version: { increment: 1 } };
  if (input.title !== undefined) data.title = input.title;
  if (input.description !== undefined) data.description = input.description;
  if (input.priority !== undefined) data.priority = input.priority;
  if (input.assigneeId !== undefined) data.assigneeId = input.assigneeId;
  if (input.dueDate !== undefined) {
    data.dueDate = input.dueDate ? dateOnlyToUtcDate(input.dueDate) : null;
  }
  if (input.deadline !== undefined) {
    data.deadline = input.deadline ? dateOnlyToUtcDate(input.deadline) : null;
  }

  return prisma.$transaction(async (tx) => {
    if (files.length) {
      const saved = await appendTaskFiles(tx, taskId, project.teamId, files);
      if (!saved.ok) return saved;
    }
    const result = await tx.task.updateMany({
      where: { id: taskId, projectId: project.id, project: { teamId: project.teamId } },
      data,
    });
    if (result.count === 0) return { ok: false, code: 'NOT_FOUND' } as const;
    const row = await tx.task.findUniqueOrThrow({ where: { id: taskId }, select: TASK_SELECT });
    return { ok: true, task: mapTask(row) } as const;
  });
}

export type MoveTaskResult =
  | { readonly ok: true; readonly task: BoardTask }
  | { readonly ok: false; readonly code: 'NOT_FOUND' }
  | {
      readonly ok: false;
      readonly code: 'VERSION_CONFLICT';
      readonly current: {
        readonly id: string;
        readonly status: TaskStatus;
        readonly position: number;
        readonly version: number;
      };
    };

/**
 * Move a task transactionally. The order of all columns is compacted again
 * (0..n-1) and every card whose position/status changed has its version
 * incremented, so a stale board from another user is rejected with
 * VERSION_CONFLICT (409).
 */
export async function moveTask(
  taskId: string,
  project: { readonly id: string; readonly teamId: string },
  input: TaskMoveInput,
): Promise<MoveTaskResult> {
  return prisma.$transaction(
    async (tx) => {
      await lockBoard(tx, project.id);
      const rows = await tx.task.findMany({
        where: { projectId: project.id, project: { teamId: project.teamId } },
        select: { id: true, status: true, position: true, version: true, completedAt: true },
      });
      const target = rows.find((row) => row.id === taskId);
      if (!target) return { ok: false, code: 'NOT_FOUND' } as const;
      if (target.version !== input.version) {
        return {
          ok: false,
          code: 'VERSION_CONFLICT',
          current: {
            id: target.id,
            status: target.status,
            position: target.position,
            version: target.version,
          },
        } as const;
      }

      const plan = planTaskMove(buildColumns(rows), taskId, input.status, input.position);
      if (!plan) return { ok: false, code: 'NOT_FOUND' } as const;

      const before = new Map(rows.map((row) => [row.id, `${row.status}:${row.position}`]));
      for (const assignment of plan.assignments) {
        if (before.get(assignment.id) === `${assignment.status}:${assignment.position}`) continue;
        let completedAtUpdate: Date | null | undefined = undefined;
        if (assignment.id === taskId) {
          if (assignment.status === 'DONE' && target.status !== 'DONE') {
            completedAtUpdate = new Date();
          } else if (assignment.status !== 'DONE' && target.status === 'DONE') {
            completedAtUpdate = null;
          }
        }
        const updated = await tx.task.updateMany({
          where: { id: assignment.id, projectId: project.id },
          data: {
            status: assignment.status,
            position: assignment.position,
            ...(completedAtUpdate !== undefined ? { completedAt: completedAtUpdate } : {}),
            version: { increment: 1 },
          },
        });
        if (updated.count === 0) throw new Error('task_move_update_failed');
      }

      const row = await tx.task.findUnique({ where: { id: taskId }, select: TASK_SELECT });
      if (!row) return { ok: false, code: 'NOT_FOUND' } as const;
      return { ok: true, task: mapTask(row) } as const;
    },
    { timeout: 15_000 },
  );
}

export type DeleteTaskResult =
  | { readonly ok: true; readonly id: string }
  | { readonly ok: false; readonly code: 'NOT_FOUND' };

/**
 * Delete a task (checklist, comments, and attachments are deleted via ON DELETE
 * CASCADE), then compact the source column positions. Shifted card versions
 * are incremented.
 */
export async function deleteTask(
  taskId: string,
  project: { readonly id: string; readonly teamId: string },
): Promise<DeleteTaskResult> {
  return prisma.$transaction(
    async (tx) => {
      await lockBoard(tx, project.id);
      const rows = await tx.task.findMany({
        where: { projectId: project.id, project: { teamId: project.teamId } },
        select: { id: true, status: true, position: true },
      });
      const plan = planTaskRemoval(buildColumns(rows), taskId);
      if (!plan) return { ok: false, code: 'NOT_FOUND' } as const;

      const deleted = await tx.task.deleteMany({
        where: { id: taskId, projectId: project.id },
      });
      if (deleted.count === 0) return { ok: false, code: 'NOT_FOUND' } as const;

      const before = new Map(rows.map((row) => [row.id, row.position]));
      for (const assignment of plan.assignments) {
        if (before.get(assignment.id) === assignment.position) continue;
        await tx.task.updateMany({
          where: { id: assignment.id, projectId: project.id },
          data: { position: assignment.position, version: { increment: 1 } },
        });
      }
      return { ok: true, id: taskId } as const;
    },
    { timeout: 15_000 },
  );
}
