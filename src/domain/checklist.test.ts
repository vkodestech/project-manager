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
  it('accepts item text and trims surrounding whitespace', () => {
    expect(validateChecklistCreate({ content: '  Prepare demo slides  ' })).toEqual({
      ok: true,
      value: { content: 'Prepare demo slides' },
    });
  });

  it('rejects empty text, non-strings, and text over 500 characters', () => {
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
  it('accepts a boolean isDone and/or new content', () => {
    expect(validateChecklistUpdate({ isDone: true })).toEqual({
      ok: true,
      value: { isDone: true },
    });
    expect(validateChecklistUpdate({ content: '  Revise text  ' })).toEqual({
      ok: true,
      value: { content: 'Revise text' },
    });
    expect(validateChecklistUpdate({ isDone: false, content: 'New' })).toEqual({
      ok: true,
      value: { isDone: false, content: 'New' },
    });
  });

  it('rejects non-boolean isDone, empty content, and a body with no fields', () => {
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
  it('accepts a valid list of unique ids', () => {
    expect(validateChecklistReorder({ ids: ['a', 'b', 'c'] })).toEqual({
      ok: true,
      value: { ids: ['a', 'b', 'c'] },
    });
  });

  it('rejects empty lists, duplicates, and invalid elements', () => {
    for (const ids of [[], 'abc', null, ['a', 'a'], ['a', 1], [''], [null]]) {
      const result = validateChecklistReorder({ ids });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.fields.ids).toBeDefined();
    }
  });
});

describe('checklistSummary', () => {
  it('counts total and done items', () => {
    expect(checklistSummary([])).toEqual({ total: 0, done: 0 });
    expect(
      checklistSummary([{ isDone: true }, { isDone: false }, { isDone: true }]),
    ).toEqual({ total: 3, done: 2 });
  });
});

describe('checklist ordering', () => {
  const items = [
    { id: 'b', position: 2 },
    { id: 'c', position: 0 },
    { id: 'a', position: 1 },
  ];

  it('sortChecklistItems sorts by position then id', () => {
    expect(sortChecklistItems(items).map((item) => item.id)).toEqual(['c', 'a', 'b']);
    expect(
      sortChecklistItems([
        { id: 'b', position: 0 },
        { id: 'a', position: 0 },
      ]).map((item) => item.id),
    ).toEqual(['a', 'b']);
  });

  it('nextChecklistPosition appends a new item at the end', () => {
    expect(nextChecklistPosition([])).toBe(0);
    expect(nextChecklistPosition(items)).toBe(3);
  });

  it('compactPositions compacts positions to 0..n-1', () => {
    expect(compactPositions(items)).toEqual([
      { id: 'c', position: 0 },
      { id: 'a', position: 1 },
      { id: 'b', position: 2 },
    ]);
    expect(compactPositions([])).toEqual([]);
  });

  it('isChecklistPermutation requires the exact same set of ids', () => {
    expect(isChecklistPermutation(['a', 'b', 'c'], ['c', 'a', 'b'])).toBe(true);
    expect(isChecklistPermutation(['a', 'b', 'c'], ['a', 'b'])).toBe(false);
    expect(isChecklistPermutation(['a', 'b'], ['a', 'b', 'c'])).toBe(false);
    expect(isChecklistPermutation(['a', 'b'], ['a', 'a'])).toBe(false);
    expect(isChecklistPermutation(['a', 'b'], ['a', 'x'])).toBe(false);
    expect(isChecklistPermutation([], [])).toBe(true);
  });
});
