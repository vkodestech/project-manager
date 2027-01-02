import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import { TASK_FILE_LIMIT } from '@/domain/task-file';

export type TaskFileInput = Pick<Prisma.TaskFileCreateManyInput, 'filename' | 'mimeType' | 'size' | 'data'>;

const metadata = { id: true, filename: true, mimeType: true, size: true, createdAt: true } as const;

export async function listTaskFiles(taskId: string) {
  const files = await prisma.taskFile.findMany({
    where: { taskId }, select: metadata, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    take: TASK_FILE_LIMIT,
  });
  return files.map((file) => ({ ...file, createdAt: file.createdAt.toISOString() }));
}

export type TaskFileSummary = Awaited<ReturnType<typeof listTaskFiles>>[number];

export function getTaskFile(taskId: string, fileId: string) {
  return prisma.taskFile.findFirst({
    where: { id: fileId, taskId }, select: { filename: true, mimeType: true, data: true },
  });
}

export async function deleteTaskFile(taskId: string, fileId: string) {
  const result = await prisma.taskFile.deleteMany({
    where: { id: fileId, taskId, task: { project: { archivedAt: null } } },
  });
  return result.count > 0;
}

/** Lock the task until commit so concurrent uploads do not exceed the limit. */
export async function appendTaskFiles(
  tx: Prisma.TransactionClient, taskId: string, teamId: string, files: TaskFileInput[],
) {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT t.id FROM "Task" t JOIN "Project" p ON p.id = t."projectId"
    WHERE t.id = ${taskId} AND p."teamId" = ${teamId} AND p."archivedAt" IS NULL
    FOR UPDATE OF t FOR SHARE OF p`;
  if (!rows.length) return { ok: false, code: 'NOT_FOUND' } as const;
  const count = await tx.taskFile.count({ where: { taskId } });
  if (count + files.length > TASK_FILE_LIMIT) return { ok: false, code: 'FILE_LIMIT' } as const;
  const created = await tx.taskFile.createManyAndReturn({
    data: files.map((file) => ({ ...file, taskId })), select: metadata,
  });
  return { ok: true, files: created } as const;
}

export function createTaskFiles(taskId: string, teamId: string, files: TaskFileInput[]) {
  return prisma.$transaction((tx) => appendTaskFiles(tx, taskId, teamId, files));
}
