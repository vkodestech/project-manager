/**
 * Aturan domain komentar tugas (murni, tanpa I/O).
 *
 * F8:
 * - Teks komentar wajib diisi, 1–2000 karakter (dipangkas spasi tepinya).
 * - Komentar diurutkan kronologis (createdAt menaik, id sebagai tie-breaker).
 * - Penulis dapat menghapus komentarnya sendiri; ADMIN dapat menghapus semua
 *   komentar di tim. Komentar tidak dapat diedit (MVP).
 * - Waktu ditampilkan dalam format id-ID, zona Asia/Jakarta:
 *   contoh "31 Des 2026, 14.05".
 */

import type { TeamRole } from './authz';
import type { ValidationResult } from './projects';

export const COMMENT_BODY_MAX = 2000;

export interface CommentAuthor {
  readonly id: string;
  readonly name: string;
}

export interface CommentView {
  readonly id: string;
  readonly taskId: string;
  readonly body: string;
  readonly author: CommentAuthor;
  readonly createdAt: string;
  readonly canDelete: boolean;
}

export interface CommentCreateInput {
  readonly body: string;
}

export interface CommentViewer {
  readonly userId: string;
  readonly role: TeamRole;
}

export function validateCommentCreate(
  body: Record<string, unknown>,
): ValidationResult<CommentCreateInput> {
  const fields: Record<string, string> = {};
  const raw = body.body;
  if (typeof raw !== 'string') {
    fields.body = 'Teks komentar wajib diisi.';
    return { ok: false, fields };
  }
  const teks = raw.trim();
  if (teks.length === 0) {
    fields.body = 'Teks komentar wajib diisi.';
    return { ok: false, fields };
  }
  if (teks.length > COMMENT_BODY_MAX) {
    fields.body = `Teks komentar maksimal ${COMMENT_BODY_MAX} karakter.`;
    return { ok: false, fields };
  }
  return { ok: true, value: { body: teks } };
}

/** ADMIN boleh menghapus komentar apa pun; MEMBER hanya miliknya sendiri. */
export function canDeleteComment(
  comment: { readonly authorId: string },
  viewer: CommentViewer,
): boolean {
  return viewer.role === 'ADMIN' || comment.authorId === viewer.userId;
}

/** Urutan kronologis deterministik: createdAt menaik lalu id. */
export function sortComments<T extends { readonly id: string; readonly createdAt: string }>(
  comments: readonly T[],
): T[] {
  return [...comments].sort((a, b) => {
    if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
    if (a.id === b.id) return 0;
    return a.id < b.id ? -1 : 1;
  });
}

const COMMENT_TIME_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'Asia/Jakarta',
});

/** Format waktu komentar id-ID, mis. "31 Des 2026, 14.05". */
export function formatCommentTime(iso: string): string {
  const tanggal = new Date(iso);
  if (Number.isNaN(tanggal.getTime())) return '-';
  return COMMENT_TIME_FORMATTER.format(tanggal);
}
