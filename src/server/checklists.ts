import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import {
  checklistSummary,
  compactPositions,
  isChecklistPermutation,
  nextChecklistPosition,
  sortChecklistItems,
  type ChecklistItemView,
  type ChecklistPayload,
  type ChecklistUpdateInput,
} from '@/domain/checklist';

const ITEM_SELECT = {
  id: true,
  content: true,
  isDone: true,
  position: true,
  createdAt: true,
  updatedAt: true,
} as const;

type ItemRow = Prisma.ChecklistItemGetPayload<{ select: typeof ITEM_SELECT }>;

function mapItem(row: ItemRow): ChecklistItemView {
  return {
    id: row.id,
    content: row.content,
    isDone: row.isDone,
    position: row.position,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toPayload(items: readonly ChecklistItemView[]): ChecklistPayload {
  return { items, summary: checklistSummary(items) };
}

async function fetchItems(
  taskId: string,
  tx?: Prisma.TransactionClient,
): Promise<ChecklistItemView[]> {
  const client = tx ?? prisma;
  const rows = await client.checklistItem.findMany({
    where: { taskId },
    orderBy: [{ position: 'asc' }, { id: 'asc' }],
    select: ITEM_SELECT,
  });
  return rows.map(mapItem);
}

/**
 * Kunci advisory transaksi per tugas agar tambah/hapus/urut ulang checklist
 * berjalan berurutan dan posisi tidak kembar. Dilepas otomatis saat commit.
 */
async function lockChecklist(tx: Prisma.TransactionClient, taskId: string): Promise<void> {
  const key = `checklist:${taskId}`;
  await tx.$queryRaw`SELECT 1::int AS ok FROM (SELECT pg_advisory_xact_lock(hashtext(${key}))) AS _lock`;
}

export type ChecklistMutationResult =
  | { readonly ok: true; readonly data: ChecklistPayload }
  | { readonly ok: false; readonly code: 'NOT_FOUND' | 'ITEMS_MISMATCH' };

/** Semua item checklist satu tugas, terurut position lalu id. */
export async function listChecklistItems(taskId: string): Promise<ChecklistItemView[]> {
  return sortChecklistItems(await fetchItems(taskId));
}

/** Tambah item checklist di akhir daftar. */
export async function createChecklistItem(
  taskId: string,
  content: string,
): Promise<ChecklistMutationResult> {
  return prisma.$transaction(
    async (tx) => {
      await lockChecklist(tx, taskId);
      const task = await tx.task.findUnique({ where: { id: taskId }, select: { id: true } });
      if (!task) return { ok: false, code: 'NOT_FOUND' } as const;

      const rows = await tx.checklistItem.findMany({
        where: { taskId },
        select: { position: true },
      });
      const position = nextChecklistPosition(rows);
      await tx.checklistItem.create({
        data: { taskId, content, position },
      });
      const items = await fetchItems(taskId, tx);
      return { ok: true, data: toPayload(items) } as const;
    },
    { timeout: 10_000 },
  );
}

/** Ubah teks dan/atau status selesai satu item checklist milik tugas. */
export async function updateChecklistItem(
  taskId: string,
  itemId: string,
  input: ChecklistUpdateInput,
): Promise<ChecklistMutationResult> {
  return prisma.$transaction(
    async (tx) => {
      await lockChecklist(tx, taskId);
      const data: Prisma.ChecklistItemUpdateManyMutationInput = {};
      if (input.content !== undefined) data.content = input.content;
      if (input.isDone !== undefined) data.isDone = input.isDone;

      const updated = await tx.checklistItem.updateMany({
        where: { id: itemId, taskId },
        data,
      });
      if (updated.count === 0) return { ok: false, code: 'NOT_FOUND' } as const;

      const items = await fetchItems(taskId, tx);
      return { ok: true, data: toPayload(items) } as const;
    },
    { timeout: 10_000 },
  );
}

/** Hapus satu item checklist lalu rapatkan posisi item tersisa menjadi 0..n-1. */
export async function deleteChecklistItem(
  taskId: string,
  itemId: string,
): Promise<ChecklistMutationResult> {
  return prisma.$transaction(
    async (tx) => {
      await lockChecklist(tx, taskId);
      const deleted = await tx.checklistItem.deleteMany({
        where: { id: itemId, taskId },
      });
      if (deleted.count === 0) return { ok: false, code: 'NOT_FOUND' } as const;

      const remaining = await tx.checklistItem.findMany({
        where: { taskId },
        orderBy: [{ position: 'asc' }, { id: 'asc' }],
        select: { id: true, position: true },
      });
      for (const assignment of compactPositions(remaining)) {
        const current = remaining.find((row) => row.id === assignment.id);
        if (current && current.position === assignment.position) continue;
        await tx.checklistItem.updateMany({
          where: { id: assignment.id, taskId },
          data: { position: assignment.position },
        });
      }

      const items = await fetchItems(taskId, tx);
      return { ok: true, data: toPayload(items) } as const;
    },
    { timeout: 10_000 },
  );
}

/**
 * Terapkan urutan baru. `ids` harus permutasi persis dari item tugas saat ini;
 * bila tidak (mis. item berubah di tempat lain), kembalikan ITEMS_MISMATCH dan
 * klien memuat ulang daftar terbaru.
 */
export async function reorderChecklistItems(
  taskId: string,
  ids: readonly string[],
): Promise<ChecklistMutationResult> {
  return prisma.$transaction(
    async (tx) => {
      await lockChecklist(tx, taskId);
      const task = await tx.task.findUnique({ where: { id: taskId }, select: { id: true } });
      if (!task) return { ok: false, code: 'NOT_FOUND' } as const;

      const rows = await tx.checklistItem.findMany({
        where: { taskId },
        select: { id: true },
      });
      const currentIds = rows.map((row) => row.id);
      if (!isChecklistPermutation(currentIds, ids)) {
        return { ok: false, code: 'ITEMS_MISMATCH' } as const;
      }

      for (const [position, id] of ids.entries()) {
        await tx.checklistItem.updateMany({
          where: { id, taskId },
          data: { position },
        });
      }

      const items = await fetchItems(taskId, tx);
      return { ok: true, data: toPayload(items) } as const;
    },
    { timeout: 10_000 },
  );
}
