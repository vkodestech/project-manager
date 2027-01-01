import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import {
  canDeleteComment,
  sortComments,
  type CommentView,
  type CommentViewer,
} from '@/domain/comments';

const COMMENT_SELECT = {
  id: true,
  taskId: true,
  body: true,
  authorId: true,
  createdAt: true,
  author: { select: { id: true, name: true } },
} as const;

type CommentRow = Prisma.CommentGetPayload<{ select: typeof COMMENT_SELECT }>;

function mapComment(row: CommentRow, viewer: CommentViewer): CommentView {
  return {
    id: row.id,
    taskId: row.taskId,
    body: row.body,
    author: { id: row.author.id, name: row.author.name },
    createdAt: row.createdAt.toISOString(),
    canDelete: canDeleteComment({ authorId: row.authorId }, viewer),
  };
}

/** Semua komentar satu tugas, terurut kronologis (createdAt lalu id). */
export async function listComments(
  taskId: string,
  viewer: CommentViewer,
): Promise<CommentView[]> {
  const rows = await prisma.comment.findMany({
    where: { taskId },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: COMMENT_SELECT,
  });
  return sortComments(rows.map((row) => mapComment(row, viewer)));
}

/** Tambah komentar; null bila tugas sudah tidak ada (balapan penghapusan). */
export async function createComment(
  taskId: string,
  authorId: string,
  body: string,
  viewer: CommentViewer,
): Promise<CommentView | null> {
  const task = await prisma.task.findUnique({ where: { id: taskId }, select: { id: true } });
  if (!task) return null;
  const row = await prisma.comment.create({
    data: { taskId, authorId, body },
    select: COMMENT_SELECT,
  });
  return mapComment(row, viewer);
}

export type DeleteCommentResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly code: 'NOT_FOUND' | 'FORBIDDEN' };

/**
 * Hapus komentar milik sendiri (MEMBER) atau komentar siapa pun (ADMIN).
 * Komentar di luar tugas yang dimaksud → NOT_FOUND (tidak membocorkan).
 */
export async function deleteComment(
  taskId: string,
  commentId: string,
  viewer: CommentViewer,
): Promise<DeleteCommentResult> {
  const row = await prisma.comment.findFirst({
    where: { id: commentId, taskId },
    select: { id: true, authorId: true },
  });
  if (!row) return { ok: false, code: 'NOT_FOUND' };
  if (!canDeleteComment({ authorId: row.authorId }, viewer)) {
    return { ok: false, code: 'FORBIDDEN' };
  }
  const result = await prisma.comment.deleteMany({ where: { id: commentId, taskId } });
  if (result.count === 0) return { ok: false, code: 'NOT_FOUND' };
  return { ok: true };
}
