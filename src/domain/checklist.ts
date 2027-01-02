/**
 * Task checklist domain rules (pure, no I/O).
 *
 * F7:
 * - Item text is required, 1–500 characters (leading/trailing whitespace trimmed).
 * - Items are always ordered by ascending position, then id as tie-breaker.
 * - New item position = current item count (appended at the end).
 * - After deletion, positions are compacted to 0..n-1.
 * - Reordering is only valid when the submitted id list is an exact
 *   permutation of the existing items (no missing/foreign/duplicate items).
 */

import type { ValidationResult } from './projects';

export const CHECKLIST_CONTENT_MAX = 500;

export interface ChecklistItemView {
  readonly id: string;
  readonly content: string;
  readonly isDone: boolean;
  readonly position: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ChecklistSummary {
  readonly total: number;
  readonly done: number;
}

export interface ChecklistPayload {
  readonly items: readonly ChecklistItemView[];
  readonly summary: ChecklistSummary;
}

export interface ChecklistCreateInput {
  readonly content: string;
}

export interface ChecklistUpdateInput {
  readonly content?: string;
  readonly isDone?: boolean;
}

export interface ChecklistReorderInput {
  readonly ids: readonly string[];
}

function hasField(body: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(body, key);
}

function readContent(raw: unknown, fields: Record<string, string>): string {
  if (typeof raw !== 'string') {
    fields.content = 'Checklist item text is required.';
    return '';
  }
  const content = raw.trim();
  if (content.length === 0) {
    fields.content = 'Checklist item text is required.';
    return '';
  }
  if (content.length > CHECKLIST_CONTENT_MAX) {
    fields.content = `Checklist item text must be at most ${CHECKLIST_CONTENT_MAX} characters.`;
    return '';
  }
  return content;
}

export function validateChecklistCreate(
  body: Record<string, unknown>,
): ValidationResult<ChecklistCreateInput> {
  const fields: Record<string, string> = {};
  const content = readContent(body.content, fields);
  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value: { content } };
}

export function validateChecklistUpdate(
  body: Record<string, unknown>,
): ValidationResult<ChecklistUpdateInput> {
  const fields: Record<string, string> = {};
  const value: { content?: string; isDone?: boolean } = {};

  if (hasField(body, 'content')) value.content = readContent(body.content, fields);
  if (hasField(body, 'isDone')) {
    if (typeof body.isDone !== 'boolean') {
      fields.isDone = 'Invalid checklist item done status.';
    } else {
      value.isDone = body.isDone;
    }
  }

  if (Object.keys(fields).length === 0 && Object.keys(value).length === 0) {
    fields._form = 'No changes were sent.';
  }
  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value };
}

const MAX_REORDER_ITEMS = 500;
const ITEM_ID_MAX = 64;

export function validateChecklistReorder(
  body: Record<string, unknown>,
): ValidationResult<ChecklistReorderInput> {
  const fields: Record<string, string> = {};
  const raw = body.ids;
  if (!Array.isArray(raw) || raw.length === 0) {
    fields.ids = 'Invalid checklist item order list.';
    return { ok: false, fields };
  }
  if (raw.length > MAX_REORDER_ITEMS) {
    fields.ids = 'Checklist item order list is too long.';
    return { ok: false, fields };
  }
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== 'string' || item.length === 0 || item.length > ITEM_ID_MAX) {
      fields.ids = 'Invalid checklist item order list.';
      return { ok: false, fields };
    }
    if (seen.has(item)) {
      fields.ids = 'Checklist item order list contains duplicate items.';
      return { ok: false, fields };
    }
    seen.add(item);
    ids.push(item);
  }
  return { ok: true, value: { ids } };
}

/** Summary of total and done items for the "2/4" indicator. */
export function checklistSummary(
  items: readonly { readonly isDone: boolean }[],
): ChecklistSummary {
  let done = 0;
  for (const item of items) if (item.isDone) done += 1;
  return { total: items.length, done };
}

/** Position for a new item: at the end of the list based on the current item count. */
export function nextChecklistPosition(items: readonly { readonly position: number }[]): number {
  return items.length;
}

/**
 * True when `ids` is an exact permutation of `currentIds`:
 * same length, no duplicates, and every id is known.
 */
export function isChecklistPermutation(
  currentIds: readonly string[],
  ids: readonly string[],
): boolean {
  if (ids.length !== currentIds.length) return false;
  const known = new Set(currentIds);
  if (known.size !== currentIds.length) return false;
  const seen = new Set<string>();
  for (const id of ids) {
    if (!known.has(id) || seen.has(id)) return false;
    seen.add(id);
  }
  return seen.size === known.size;
}

/** Sort items by ascending position, then id (deterministic). */
export function sortChecklistItems<T extends { readonly id: string; readonly position: number }>(
  items: readonly T[],
): T[] {
  return [...items].sort((a, b) => {
    if (a.position !== b.position) return a.position - b.position;
    if (a.id === b.id) return 0;
    return a.id < b.id ? -1 : 1;
  });
}

/** New positions 0..n-1 for the remaining items after deletion. */
export function compactPositions<T extends { readonly id: string; readonly position: number }>(
  items: readonly T[],
): { readonly id: string; readonly position: number }[] {
  return sortChecklistItems(items).map((item, index) => ({ id: item.id, position: index }));
}
