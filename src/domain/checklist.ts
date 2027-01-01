/**
 * Aturan domain checklist tugas (murni, tanpa I/O).
 *
 * F7:
 * - Teks item wajib diisi, 1–500 karakter (dipangkas spasi tepinya).
 * - Item selalu terurut position menaik lalu id sebagai tie-breaker.
 * - Posisi item baru = jumlah item saat ini (ditambahkan di akhir).
 * - Setelah penghapusan, posisi dirapatkan menjadi 0..n-1.
 * - Urutan ulang hanya sah bila daftar id yang dikirim adalah permutasi
 *   persis dari item yang ada (tidak ada item hilang/asing/ganda).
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
    fields.content = 'Teks item checklist wajib diisi.';
    return '';
  }
  const content = raw.trim();
  if (content.length === 0) {
    fields.content = 'Teks item checklist wajib diisi.';
    return '';
  }
  if (content.length > CHECKLIST_CONTENT_MAX) {
    fields.content = `Teks item checklist maksimal ${CHECKLIST_CONTENT_MAX} karakter.`;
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
      fields.isDone = 'Status selesai item checklist tidak valid.';
    } else {
      value.isDone = body.isDone;
    }
  }

  if (Object.keys(fields).length === 0 && Object.keys(value).length === 0) {
    fields._form = 'Tidak ada perubahan yang dikirim.';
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
    fields.ids = 'Daftar urutan item checklist tidak valid.';
    return { ok: false, fields };
  }
  if (raw.length > MAX_REORDER_ITEMS) {
    fields.ids = 'Daftar urutan item checklist terlalu panjang.';
    return { ok: false, fields };
  }
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== 'string' || item.length === 0 || item.length > ITEM_ID_MAX) {
      fields.ids = 'Daftar urutan item checklist tidak valid.';
      return { ok: false, fields };
    }
    if (seen.has(item)) {
      fields.ids = 'Daftar urutan item checklist memuat item ganda.';
      return { ok: false, fields };
    }
    seen.add(item);
    ids.push(item);
  }
  return { ok: true, value: { ids } };
}

/** Ringkasan jumlah item dan item selesai untuk indikator "2/4". */
export function checklistSummary(
  items: readonly { readonly isDone: boolean }[],
): ChecklistSummary {
  let done = 0;
  for (const item of items) if (item.isDone) done += 1;
  return { total: items.length, done };
}

/** Posisi item baru: di akhir daftar berdasarkan jumlah item saat ini. */
export function nextChecklistPosition(items: readonly { readonly position: number }[]): number {
  return items.length;
}

/**
 * True bila `ids` adalah permutasi persis dari `currentIds`:
 * panjang sama, tanpa duplikat, dan setiap id dikenal.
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

/** Urutkan item sesuai position menaik lalu id (deterministik). */
export function sortChecklistItems<T extends { readonly id: string; readonly position: number }>(
  items: readonly T[],
): T[] {
  return [...items].sort((a, b) => {
    if (a.position !== b.position) return a.position - b.position;
    if (a.id === b.id) return 0;
    return a.id < b.id ? -1 : 1;
  });
}

/** Posisi baru 0..n-1 untuk item yang tersisa setelah penghapusan. */
export function compactPositions<T extends { readonly id: string; readonly position: number }>(
  items: readonly T[],
): { readonly id: string; readonly position: number }[] {
  return sortChecklistItems(items).map((item, index) => ({ id: item.id, position: index }));
}
