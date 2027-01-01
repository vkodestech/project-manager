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
  utcDateToDateOnly,
  type TaskCreateInput,
  type TaskMoveInput,
  type TaskPriority,
  type TaskStatus,
  type TaskUpdateInput,
} from '@/domain/tasks';
import { getMembership } from './workspace';

export interface BoardTask {
  readonly id: string;
  readonly title: string;
  readonly description: string | null;
  readonly status: TaskStatus;
  readonly priority: TaskPriority;
  readonly assignee: { readonly id: string; readonly name: string } | null;
  /** Tanggal tanpa waktu YYYY-MM-DD, atau null. */
  readonly dueDate: string | null;
  readonly position: number;
  readonly version: number;
  readonly checklist: { readonly total: number; readonly done: number };
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface TeamMemberSummary {
  readonly userId: string;
  readonly name: string;
  readonly email: string;
  readonly role: TeamRole;
}

const TASK_SELECT = {
  id: true,
  title: true,
  description: true,
  status: true,
  priority: true,
  dueDate: true,
  position: true,
  version: true,
  createdAt: true,
  updatedAt: true,
  assignee: { select: { id: true, name: true } },
  checklistItems: { select: { isDone: true } },
} as const;

type TaskRow = Prisma.TaskGetPayload<{ select: typeof TASK_SELECT }>;

function mapTask(row: TaskRow): BoardTask {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    assignee: row.assignee,
    dueDate: row.dueDate ? utcDateToDateOnly(row.dueDate) : null,
    position: row.position,
    version: row.version,
    checklist: {
      total: row.checklistItems.length,
      done: row.checklistItems.filter((item) => item.isDone).length,
    },
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Kunci advisory transaksi per proyek agar semua mutasi urutan Board
 * (buat, pindah, hapus) berjalan berurutan. Dipanggil di dalam transaksi
 * sehingga kunci otomatis dilepas saat commit/rollback.
 */
async function lockBoard(tx: Prisma.TransactionClient, projectId: string): Promise<void> {
  const key = `board:${projectId}`;
  await tx.$queryRaw`SELECT 1::int AS ok FROM (SELECT pg_advisory_xact_lock(hashtext(${key}))) AS _lock`;
}

/** Semua tugas satu proyek, terurut sesuai kolom Board (position lalu id). */
export async function listBoardTasks(projectId: string, teamId: string): Promise<BoardTask[]> {
  const rows = await prisma.task.findMany({
    where: { projectId, project: { teamId } },
    orderBy: [{ position: 'asc' }, { id: 'asc' }],
    select: TASK_SELECT,
  });
  return rows.map(mapTask);
}

/** Anggota tim (ADMIN lebih dulu, lalu nama) untuk pilihan penanggung jawab & halaman Anggota. */
export async function listTeamMembers(teamId: string): Promise<TeamMemberSummary[]> {
  const rows = await prisma.teamMembership.findMany({
    where: { teamId },
    select: {
      userId: true,
      role: true,
      user: { select: { name: true, email: true } },
    },
  });
  return rows
    .map((row) => ({
      userId: row.userId,
      name: row.user.name,
      email: row.user.email,
      role: row.role,
    }))
    .sort((a, b) => {
      if (a.role !== b.role) return a.role === 'ADMIN' ? -1 : 1;
      return a.name.localeCompare(b.name, 'id');
    });
}

async function fetchTaskClient(taskId: string, projectId: string): Promise<BoardTask | null> {
  const row = await prisma.task.findFirst({
    where: { id: taskId, projectId },
    select: TASK_SELECT,
  });
  return row ? mapTask(row) : null;
}

/** Satu tugas dalam proyek (untuk halaman detail); null bila tidak ada. */
export async function getTaskById(taskId: string, projectId: string): Promise<BoardTask | null> {
  return fetchTaskClient(taskId, projectId);
}

export interface TaskAccess {
  readonly task: {
    readonly id: string;
    readonly projectId: string;
    readonly version: number;
    readonly project: {
      readonly id: string;
      readonly teamId: string;
      readonly archivedAt: Date | null;
    };
  };
  readonly membership: TeamMembership;
}

/**
 * Muat tugas + keanggotaan pengguna pada tim pemilik proyeknya. Null (→ 404)
 * bila tugas tidak ada, pengguna bukan anggota tim, atau proyek diarsipkan dan
 * pengguna bukan ADMIN.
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
          position,
          createdById: userId,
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
  | { readonly ok: false; readonly code: 'ASSIGNEE_NOT_MEMBER' | 'NOT_FOUND' };

export async function updateTask(
  taskId: string,
  project: { readonly id: string; readonly teamId: string },
  input: TaskUpdateInput,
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

  const result = await prisma.task.updateMany({
    where: { id: taskId, projectId: project.id, project: { teamId: project.teamId } },
    data,
  });
  if (result.count === 0) return { ok: false, code: 'NOT_FOUND' };
  const task = await fetchTaskClient(taskId, project.id);
  if (!task) return { ok: false, code: 'NOT_FOUND' };
  return { ok: true, task };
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
 * Pindahkan tugas secara transaksional. Urutan semua kolom dirapatkan ulang
 * (0..n-1) dan setiap kartu yang berubah posisi/status dinaikkan versinya,
 * sehingga papan basi dari pengguna lain ditolak dengan VERSION_CONFLICT (409).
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
        select: { id: true, status: true, position: true, version: true },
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
        const updated = await tx.task.updateMany({
          where: { id: assignment.id, projectId: project.id },
          data: {
            status: assignment.status,
            position: assignment.position,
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
 * Hapus tugas (checklist & komentar ikut terhapus lewat ON DELETE CASCADE),
 * lalu rapatkan posisi kolom asal. Versi kartu yang bergeser dinaikkan.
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
