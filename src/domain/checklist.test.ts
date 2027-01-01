import { describe, expect, it } from 'vitest';
import {
  CHECKLIST_CONTENT_MAX,
  checklistSummary,
  compactPositions,
  isChecklistPermutation,
  nextChecklistPosition,
  sortChecklistItems,
  validateChecklistCreate,
  validateChecklistReorder,
  validateChecklistUpdate,
} from './checklist';

describe('validateChecklistCreate', () => {
  it('menerima teks item dan memangkas spasi tepi', () => {
    expect(validateChecklistCreate({ content: '  Siapkan slide demo  ' })).toEqual({
      ok: true,
      value: { content: 'Siapkan slide demo' },
    });
  });

  it('menolak teks kosong, bukan string, dan lebih dari 500 karakter', () => {
    for (const content of ['', '   ', null, undefined, 42]) {
      const result = validateChecklistCreate({ content });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.fields.content).toBeDefined();
    }
    const tooLong = validateChecklistCreate({ content: 'a'.repeat(CHECKLIST_CONTENT_MAX + 1) });
    expect(tooLong.ok).toBe(false);
    if (!tooLong.ok) expect(tooLong.fields.content).toContain('500');
    expect(validateChecklistCreate({ content: 'a'.repeat(CHECKLIST_CONTENT_MAX) }).ok).toBe(true);
  });
});

describe('validateChecklistUpdate', () => {
  it('menerima isDone boolean dan/atau content baru', () => {
    expect(validateChecklistUpdate({ isDone: true })).toEqual({
      ok: true,
      value: { isDone: true },
    });
    expect(validateChecklistUpdate({ content: '  Revisi teks  ' })).toEqual({
      ok: true,
      value: { content: 'Revisi teks' },
    });
    expect(validateChecklistUpdate({ isDone: false, content: 'Baru' })).toEqual({
      ok: true,
      value: { isDone: false, content: 'Baru' },
    });
  });

  it('menolak isDone bukan boolean, content kosong, dan body tanpa field', () => {
    const badDone = validateChecklistUpdate({ isDone: 'true' });
    expect(badDone.ok).toBe(false);
    if (!badDone.ok) expect(badDone.fields.isDone).toBeDefined();

    const emptyContent = validateChecklistUpdate({ content: '   ' });
    expect(emptyContent.ok).toBe(false);
    if (!emptyContent.ok) expect(emptyContent.fields.content).toBeDefined();

    const empty = validateChecklistUpdate({});
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.fields._form).toBeDefined();
  });
});

describe('validateChecklistReorder', () => {
  it('menerima daftar id unik yang sah', () => {
    expect(validateChecklistReorder({ ids: ['a', 'b', 'c'] })).toEqual({
      ok: true,
      value: { ids: ['a', 'b', 'c'] },
    });
  });

  it('menolak daftar kosong, ganda, dan elemen tidak valid', () => {
    for (const ids of [[], 'abc', null, ['a', 'a'], ['a', 1], [''], [null]]) {
      const result = validateChecklistReorder({ ids });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.fields.ids).toBeDefined();
    }
  });
});

describe('checklistSummary', () => {
  it('menghitung total dan selesai', () => {
    expect(checklistSummary([])).toEqual({ total: 0, done: 0 });
    expect(
      checklistSummary([{ isDone: true }, { isDone: false }, { isDone: true }]),
    ).toEqual({ total: 3, done: 2 });
  });
});

describe('urutan checklist', () => {
  const items = [
    { id: 'b', position: 2 },
    { id: 'c', position: 0 },
    { id: 'a', position: 1 },
  ];

  it('sortChecklistItems mengurutkan position lalu id', () => {
    expect(sortChecklistItems(items).map((item) => item.id)).toEqual(['c', 'a', 'b']);
    expect(
      sortChecklistItems([
        { id: 'b', position: 0 },
        { id: 'a', position: 0 },
      ]).map((item) => item.id),
    ).toEqual(['a', 'b']);
  });

  it('nextChecklistPosition menambahkan item baru di akhir', () => {
    expect(nextChecklistPosition([])).toBe(0);
    expect(nextChecklistPosition(items)).toBe(3);
  });

  it('compactPositions merapatkan posisi menjadi 0..n-1', () => {
    expect(compactPositions(items)).toEqual([
      { id: 'c', position: 0 },
      { id: 'a', position: 1 },
      { id: 'b', position: 2 },
    ]);
    expect(compactPositions([])).toEqual([]);
  });

  it('isChecklistPermutation mensyaratkan himpunan id yang persis sama', () => {
    expect(isChecklistPermutation(['a', 'b', 'c'], ['c', 'a', 'b'])).toBe(true);
    expect(isChecklistPermutation(['a', 'b', 'c'], ['a', 'b'])).toBe(false);
    expect(isChecklistPermutation(['a', 'b'], ['a', 'b', 'c'])).toBe(false);
    expect(isChecklistPermutation(['a', 'b'], ['a', 'a'])).toBe(false);
    expect(isChecklistPermutation(['a', 'b'], ['a', 'x'])).toBe(false);
    expect(isChecklistPermutation([], [])).toBe(true);
  });
});
