/**
 * Task comment domain rules (pure, no I/O).
 *
 * F8:
 * - Comment text is required, 1–2000 characters (leading/trailing whitespace trimmed).
 * - Comments are ordered chronologically (ascending createdAt, id as tie-breaker).
 * - Authors can delete their own comments; ADMIN can delete any comment in
 *   the team. Comments cannot be edited (MVP).
 * - Times are displayed in English format, Asia/Jakarta time zone:
 *   e.g. "31 Dec 2026, 14:05".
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
    fields.body = 'Comment text is required.';
    return { ok: false, fields };
  }
  const text = raw.trim();
  if (text.length === 0) {
    fields.body = 'Comment text is required.';
    return { ok: false, fields };
  }
  if (text.length > COMMENT_BODY_MAX) {
    fields.body = `Comment text must be at most ${COMMENT_BODY_MAX} characters.`;
    return { ok: false, fields };
  }
  return { ok: true, value: { body: text } };
}

/** ADMIN may delete any comment; MEMBER only their own. */
export function canDeleteComment(
  comment: { readonly authorId: string },
  viewer: CommentViewer,
): boolean {
  return viewer.role === 'ADMIN' || comment.authorId === viewer.userId;
}

/** Deterministic chronological order: ascending createdAt then id. */
export function sortComments<T extends { readonly id: string; readonly createdAt: string }>(
  comments: readonly T[],
): T[] {
  return [...comments].sort((a, b) => {
    if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
    if (a.id === b.id) return 0;
    return a.id < b.id ? -1 : 1;
  });
}

const COMMENT_TIME_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'Asia/Jakarta',
});

/** Format comment time in English, e.g. "31 Dec 2026, 14:05". */
export function formatCommentTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return COMMENT_TIME_FORMATTER.format(date);
}
