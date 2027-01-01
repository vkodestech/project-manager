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
  it('menerima input minimal dengan default status TODO & prioritas MEDIUM', () => {
    const result = validateTaskCreate({ title: '  Buat halaman kasir  ' });
    expect(result).toEqual({
      ok: true,
      value: {
        title: 'Buat halaman kasir',
        description: null,
        status: 'TODO',
        priority: 'MEDIUM',
        assigneeId: null,
        dueDate: null,
      },
    });
  });

  it('menerima semua field lengkap', () => {
    const result = validateTaskCreate({
      title: 'Riset',
      description: '  Wawancara pengguna  ',
      status: 'REVIEW',
      priority: 'URGENT',
      assigneeId: 'user_1',
      dueDate: '2026-12-31',
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toEqual({
        title: 'Riset',
        description: 'Wawancara pengguna',
        status: 'REVIEW',
        priority: 'URGENT',
        assigneeId: 'user_1',
        dueDate: '2026-12-31',
      });
    }
  });

  it('menolak judul kosong, bukan string, dan lebih dari 200 karakter', () => {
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

  it('menolak status & prioritas di luar enum', () => {
    const badStatus = validateTaskCreate({ title: 'Tugas', status: 'SELESAI' });
    expect(badStatus.ok).toBe(false);
    if (!badStatus.ok) expect(badStatus.fields.status).toBeDefined();

    const badPriority = validateTaskCreate({ title: 'Tugas', priority: 'CRITICAL' });
    expect(badPriority.ok).toBe(false);
    if (!badPriority.ok) expect(badPriority.fields.priority).toBeDefined();
  });

  it('menolak tanggal tenggat yang tidak valid atau bukan kalender nyata', () => {
    for (const dueDate of ['2026-02-30', '31-12-2026', '2026-13-01', 'besok', 20261231]) {
      const result = validateTaskCreate({ title: 'Tugas', dueDate });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.fields.dueDate).toBeDefined();
    }
  });

  it('menerima tanggal lampau (ditandai terlambat di UI)', () => {
    const result = validateTaskCreate({ title: 'Tugas', dueDate: '2020-01-15' });
    expect(result.ok).toBe(true);
  });

  it('mengubah assigneeId string kosong menjadi null', () => {
    const result = validateTaskCreate({ title: 'Tugas', assigneeId: '   ' });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.assigneeId).toBeNull();
  });
});

describe('validateTaskUpdate', () => {
  it('menerima perubahan sebagian dan null untuk mengosongkan field', () => {
    const result = validateTaskUpdate({ priority: 'HIGH', assigneeId: null, dueDate: '' });
    expect(result).toEqual({
      ok: true,
      value: { priority: 'HIGH', assigneeId: null, dueDate: null },
    });
  });

  it('menolak bila tidak ada field yang dikirim', () => {
    const result = validateTaskUpdate({});
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fields._form).toBeDefined();
  });

  it('menolak judul kosong pada update', () => {
    const result = validateTaskUpdate({ title: '  ' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fields.title).toBeDefined();
  });

  it('menolak prioritas tidak dikenal', () => {
    const result = validateTaskUpdate({ priority: 'SUPER' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fields.priority).toBeDefined();
  });
});

describe('validateTaskMove', () => {
  it('menerima pindah yang sah', () => {
    expect(validateTaskMove({ status: 'DONE', position: 0, version: 2 })).toEqual({
      ok: true,
      value: { status: 'DONE', position: 0, version: 2 },
    });
  });

  it('menolak status, posisi, atau versi tidak valid', () => {
    const cases = [
      { status: 'ARSIP', position: 0, version: 0 },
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
  it('mengurutkan berdasarkan position lalu id dan mengelompokkan per status', () => {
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

  it('memindahkan kartu ke kolom lain di indeks yang diminta dan merapatkan posisi', () => {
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

  it('menggeser urutan dalam kolom yang sama (naik & turun)', () => {
    const up = planTaskMove(base, 'c', 'TODO', 1);
    expect(up?.columns.TODO).toEqual(['a', 'c', 'b']);
    expect(up?.moved).toEqual({ id: 'c', status: 'TODO', position: 1 });

    const down = planTaskMove(base, 'a', 'TODO', 1);
    expect(down?.columns.TODO).toEqual(['b', 'a', 'c']);
    expect(down?.moved).toEqual({ id: 'a', status: 'TODO', position: 1 });
  });

  it('meng-clamp indeks tujuan ke akhir kolom', () => {
    const plan = planTaskMove(base, 'a', 'REVIEW', 99);
    expect(plan?.columns.REVIEW).toEqual(['a']);
    expect(plan?.moved).toEqual({ id: 'a', status: 'REVIEW', position: 0 });

    const sameColumn = planTaskMove(base, 'a', 'TODO', 99);
    expect(sameColumn?.columns.TODO).toEqual(['b', 'c', 'a']);
    expect(sameColumn?.moved).toEqual({ id: 'a', status: 'TODO', position: 2 });
  });

  it('tidak mengubah kolom lain yang tidak terlibat', () => {
    const plan = planTaskMove(base, 'b', 'DONE', 0);
    expect(plan?.columns.REVIEW).toEqual([]);
    expect(plan?.columns.DONE).toEqual(['b', 'z']);
    expect(base.TODO).toEqual(['a', 'b', 'c']);
  });

  it('mengembalikan null bila kartu tidak ada', () => {
    expect(planTaskMove(base, 'tidak-ada', 'DONE', 0)).toBeNull();
  });
});

describe('planTaskRemoval', () => {
  it('menghapus kartu dan merapatkan posisi kolom asal', () => {
    const columns = columnsOf({ TODO: ['a', 'b', 'c'], DONE: ['z'] });
    const plan = planTaskRemoval(columns, 'a');
    expect(plan?.columns.TODO).toEqual(['b', 'c']);
    expect(plan?.columns.DONE).toEqual(['z']);
    expect(plan?.assignments).toEqual([
      { id: 'b', status: 'TODO', position: 0 },
      { id: 'c', status: 'TODO', position: 1 },
    ]);
  });

  it('mengembalikan null bila kartu tidak ada', () => {
    expect(planTaskRemoval(columnsOf({}), 'x')).toBeNull();
  });
});

describe('nextPosition', () => {
  it('mengembalikan panjang kolom saat ini', () => {
    expect(nextPosition(columnsOf({ TODO: ['a', 'b'] }), 'TODO')).toBe(2);
    expect(nextPosition(columnsOf({}), 'REVIEW')).toBe(0);
  });
});

describe('tanggal & keterlambatan', () => {
  it('isValidDateOnly memeriksa kalender nyata', () => {
    expect(isValidDateOnly('2026-12-31')).toBe(true);
    expect(isValidDateOnly('2024-02-29')).toBe(true);
    expect(isValidDateOnly('2026-02-29')).toBe(false);
    expect(isValidDateOnly('2026-00-10')).toBe(false);
    expect(isValidDateOnly('2026-1-1')).toBe(false);
  });

  it('formatDateOnly memformat tanggal Indonesia', () => {
    expect(formatDateOnly('2026-12-31')).toBe('31 Des 2026');
    expect(formatDateOnly(null)).toBeNull();
    expect(formatDateOnly('bukan-tanggal')).toBeNull();
  });

  it('isTaskOverdue hanya untuk tugas belum selesai yang lewat tenggat', () => {
    expect(isTaskOverdue('2026-12-30', '2026-12-31', 'TODO')).toBe(true);
    expect(isTaskOverdue('2026-12-31', '2026-12-31', 'TODO')).toBe(false);
    expect(isTaskOverdue('2026-12-30', '2026-12-31', 'DONE')).toBe(false);
    expect(isTaskOverdue(null, '2026-12-31', 'TODO')).toBe(false);
  });

  it('todayDateOnly memakai UTC', () => {
    expect(todayDateOnly(new Date('2026-12-31T23:30:00-05:00'))).toBe('2027-01-01');
  });
});
