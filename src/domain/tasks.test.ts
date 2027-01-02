import { describe, expect, it } from 'vitest';
import {
  buildColumns,
  formatDateOnly,
  isTaskOverdue,
  isValidDateOnly,
  nextPosition,
  planTaskMove,
  planTaskRemoval,
  todayDateOnly,
  validateTaskCreate,
  validateTaskMove,
  validateTaskUpdate,
  type BoardColumns,
} from './tasks';

function columnsOf(partial: Partial<BoardColumns>): BoardColumns {
  return { TODO: [], IN_PROGRESS: [], REVIEW: [], DONE: [], ...partial };
}

describe('validateTaskCreate', () => {
  it('accepts minimal input with default status TODO & priority MEDIUM', () => {
    const result = validateTaskCreate({ title: '  Build the cashier page  ' });
    expect(result).toEqual({
      ok: true,
      value: {
        title: 'Build the cashier page',
        description: null,
        status: 'TODO',
        priority: 'MEDIUM',
        assigneeId: null,
        dueDate: null,
      },
    });
  });

  it('accepts all fields filled in', () => {
    const result = validateTaskCreate({
      title: 'Research',
      description: '  User interviews  ',
      status: 'REVIEW',
      priority: 'URGENT',
      assigneeId: 'user_1',
      dueDate: '2026-12-31',
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toEqual({
        title: 'Research',
        description: 'User interviews',
        status: 'REVIEW',
        priority: 'URGENT',
        assigneeId: 'user_1',
        dueDate: '2026-12-31',
      });
    }
  });

  it('rejects empty titles, non-strings, and titles over 200 characters', () => {
    for (const title of ['', '   ', null, 42]) {
      const result = validateTaskCreate({ title });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.fields.title).toBeDefined();
    }
    const tooLong = validateTaskCreate({ title: 'a'.repeat(201) });
    expect(tooLong.ok).toBe(false);
    if (!tooLong.ok) expect(tooLong.fields.title).toContain('200');
    expect(validateTaskCreate({ title: 'a'.repeat(200) }).ok).toBe(true);
  });

  it('rejects status & priority outside the enum', () => {
    const badStatus = validateTaskCreate({ title: 'Task', status: 'FINISHED' });
    expect(badStatus.ok).toBe(false);
    if (!badStatus.ok) expect(badStatus.fields.status).toBeDefined();

    const badPriority = validateTaskCreate({ title: 'Task', priority: 'CRITICAL' });
    expect(badPriority.ok).toBe(false);
    if (!badPriority.ok) expect(badPriority.fields.priority).toBeDefined();
  });

  it('rejects invalid due dates or non-real calendar dates', () => {
    for (const dueDate of ['2026-02-30', '31-12-2026', '2026-13-01', 'tomorrow', 20261231]) {
      const result = validateTaskCreate({ title: 'Task', dueDate });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.fields.dueDate).toBeDefined();
    }
  });

  it('accepts past dates (flagged as overdue in the UI)', () => {
    const result = validateTaskCreate({ title: 'Task', dueDate: '2020-01-15' });
    expect(result.ok).toBe(true);
  });

  it('turns an empty assigneeId string into null', () => {
    const result = validateTaskCreate({ title: 'Task', assigneeId: '   ' });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.assigneeId).toBeNull();
  });
});

describe('validateTaskUpdate', () => {
  it('accepts partial changes and null to clear fields', () => {
    const result = validateTaskUpdate({ priority: 'HIGH', assigneeId: null, dueDate: '' });
    expect(result).toEqual({
      ok: true,
      value: { priority: 'HIGH', assigneeId: null, dueDate: null },
    });
  });

  it('rejects when no fields were sent', () => {
    const result = validateTaskUpdate({});
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fields._form).toBeDefined();
  });

  it('rejects an empty title on update', () => {
    const result = validateTaskUpdate({ title: '  ' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fields.title).toBeDefined();
  });

  it('rejects an unknown priority', () => {
    const result = validateTaskUpdate({ priority: 'SUPER' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fields.priority).toBeDefined();
  });
});

describe('validateTaskMove', () => {
  it('accepts a valid move', () => {
    expect(validateTaskMove({ status: 'DONE', position: 0, version: 2 })).toEqual({
      ok: true,
      value: { status: 'DONE', position: 0, version: 2 },
    });
  });

  it('rejects invalid status, position, or version', () => {
    const cases = [
      { status: 'ARCHIVED', position: 0, version: 0 },
      { status: 'DONE', position: -1, version: 0 },
      { status: 'DONE', position: 1.5, version: 0 },
      { status: 'DONE', position: 0, version: -1 },
      { status: 'DONE', position: 0 },
    ];
    for (const body of cases) {
      const result = validateTaskMove(body);
      expect(result.ok).toBe(false);
    }
  });
});

describe('buildColumns', () => {
  it('sorts by position then id and groups by status', () => {
    const columns = buildColumns([
      { id: 'b', status: 'TODO', position: 1 },
      { id: 'c', status: 'TODO', position: 0 },
      { id: 'a', status: 'TODO', position: 1 },
      { id: 'x', status: 'DONE', position: 0 },
    ]);
    expect(columns.TODO).toEqual(['c', 'a', 'b']);
    expect(columns.DONE).toEqual(['x']);
    expect(columns.REVIEW).toEqual([]);
  });
});

describe('planTaskMove', () => {
  const base = columnsOf({ TODO: ['a', 'b', 'c'], IN_PROGRESS: ['x', 'y'], DONE: ['z'] });

  it('moves a card to another column at the requested index and compacts positions', () => {
    const plan = planTaskMove(base, 'b', 'IN_PROGRESS', 1);
    expect(plan).not.toBeNull();
    if (!plan) return;
    expect(plan.columns.TODO).toEqual(['a', 'c']);
    expect(plan.columns.IN_PROGRESS).toEqual(['x', 'b', 'y']);
    expect(plan.moved).toEqual({ id: 'b', status: 'IN_PROGRESS', position: 1 });
    expect(plan.assignments).toEqual([
      { id: 'a', status: 'TODO', position: 0 },
      { id: 'c', status: 'TODO', position: 1 },
      { id: 'x', status: 'IN_PROGRESS', position: 0 },
      { id: 'b', status: 'IN_PROGRESS', position: 1 },
      { id: 'y', status: 'IN_PROGRESS', position: 2 },
    ]);
  });

  it('shifts order within the same column (up & down)', () => {
    const up = planTaskMove(base, 'c', 'TODO', 1);
    expect(up?.columns.TODO).toEqual(['a', 'c', 'b']);
    expect(up?.moved).toEqual({ id: 'c', status: 'TODO', position: 1 });

    const down = planTaskMove(base, 'a', 'TODO', 1);
    expect(down?.columns.TODO).toEqual(['b', 'a', 'c']);
    expect(down?.moved).toEqual({ id: 'a', status: 'TODO', position: 1 });
  });

  it('clamps the target index to the end of the column', () => {
    const plan = planTaskMove(base, 'a', 'REVIEW', 99);
    expect(plan?.columns.REVIEW).toEqual(['a']);
    expect(plan?.moved).toEqual({ id: 'a', status: 'REVIEW', position: 0 });

    const sameColumn = planTaskMove(base, 'a', 'TODO', 99);
    expect(sameColumn?.columns.TODO).toEqual(['b', 'c', 'a']);
    expect(sameColumn?.moved).toEqual({ id: 'a', status: 'TODO', position: 2 });
  });

  it('does not modify unrelated columns', () => {
    const plan = planTaskMove(base, 'b', 'DONE', 0);
    expect(plan?.columns.REVIEW).toEqual([]);
    expect(plan?.columns.DONE).toEqual(['b', 'z']);
    expect(base.TODO).toEqual(['a', 'b', 'c']);
  });

  it('returns null when the card does not exist', () => {
    expect(planTaskMove(base, 'missing-id', 'DONE', 0)).toBeNull();
  });
});

describe('planTaskRemoval', () => {
  it('removes a card and compacts the source column positions', () => {
    const columns = columnsOf({ TODO: ['a', 'b', 'c'], DONE: ['z'] });
    const plan = planTaskRemoval(columns, 'a');
    expect(plan?.columns.TODO).toEqual(['b', 'c']);
    expect(plan?.columns.DONE).toEqual(['z']);
    expect(plan?.assignments).toEqual([
      { id: 'b', status: 'TODO', position: 0 },
      { id: 'c', status: 'TODO', position: 1 },
    ]);
  });

  it('returns null when the card does not exist', () => {
    expect(planTaskRemoval(columnsOf({}), 'x')).toBeNull();
  });
});

describe('nextPosition', () => {
  it('returns the current column length', () => {
    expect(nextPosition(columnsOf({ TODO: ['a', 'b'] }), 'TODO')).toBe(2);
    expect(nextPosition(columnsOf({}), 'REVIEW')).toBe(0);
  });
});

describe('dates & overdue', () => {
  it('isValidDateOnly checks real calendar dates', () => {
    expect(isValidDateOnly('2026-12-31')).toBe(true);
    expect(isValidDateOnly('2024-02-29')).toBe(true);
    expect(isValidDateOnly('2026-02-29')).toBe(false);
    expect(isValidDateOnly('2026-00-10')).toBe(false);
    expect(isValidDateOnly('2026-1-1')).toBe(false);
  });

  it('formatDateOnly formats dates in English', () => {
    expect(formatDateOnly('2026-12-31')).toBe('31 Dec 2026');
    expect(formatDateOnly(null)).toBeNull();
    expect(formatDateOnly('not-a-date')).toBeNull();
  });

  it('isTaskOverdue only applies to non-done tasks past their due date', () => {
    expect(isTaskOverdue('2026-12-30', '2026-12-31', 'TODO')).toBe(true);
    expect(isTaskOverdue('2026-12-31', '2026-12-31', 'TODO')).toBe(false);
    expect(isTaskOverdue('2026-12-30', '2026-12-31', 'DONE')).toBe(false);
    expect(isTaskOverdue(null, '2026-12-31', 'TODO')).toBe(false);
  });

  it('todayDateOnly uses UTC', () => {
    expect(todayDateOnly(new Date('2026-12-31T23:30:00-05:00'))).toBe('2027-01-01');
  });
});
