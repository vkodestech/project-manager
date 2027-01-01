import { describe, expect, it } from 'vitest';
import {
  PROJECT_DESCRIPTION_MAX,
  PROJECT_NAME_MAX,
  projectNameKey,
  projectProgress,
  validateProjectCreate,
  validateProjectUpdate,
} from './projects';

describe('validateProjectCreate', () => {
  it('menerima nama & deskripsi lalu melakukan trim', () => {
    const result = validateProjectCreate({ name: '  Aplikasi Kasir  ', description: '  Catatan  ' });
    expect(result).toEqual({ ok: true, value: { name: 'Aplikasi Kasir', description: 'Catatan' } });
  });

  it('mengubah deskripsi kosong menjadi null', () => {
    const result = validateProjectCreate({ name: 'Proyek', description: '   ' });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.description).toBeNull();
  });

  it('menolak nama kosong, bukan string, dan terlalu panjang', () => {
    expect(validateProjectCreate({ name: '   ' })).toEqual({
      ok: false,
      fields: { name: 'Nama proyek wajib diisi.' },
    });
    expect(validateProjectCreate({}).ok).toBe(false);
    const tooLong = validateProjectCreate({ name: 'a'.repeat(PROJECT_NAME_MAX + 1) });
    expect(tooLong.ok).toBe(false);
    if (!tooLong.ok) expect(tooLong.fields.name).toContain(String(PROJECT_NAME_MAX));
  });

  it('menerima nama tepat di batas maksimum', () => {
    const result = validateProjectCreate({ name: 'a'.repeat(PROJECT_NAME_MAX) });
    expect(result.ok).toBe(true);
  });

  it('menolak deskripsi bukan string atau terlalu panjang', () => {
    const notString = validateProjectCreate({ name: 'Proyek', description: 12 });
    expect(notString.ok).toBe(false);
    if (!notString.ok) expect(notString.fields.description).toBeDefined();

    const tooLong = validateProjectCreate({
      name: 'Proyek',
      description: 'x'.repeat(PROJECT_DESCRIPTION_MAX + 1),
    });
    expect(tooLong.ok).toBe(false);
    if (!tooLong.ok) expect(tooLong.fields.description).toContain(String(PROJECT_DESCRIPTION_MAX));
  });
});

describe('validateProjectUpdate', () => {
  it('menerima perubahan sebagian', () => {
    expect(validateProjectUpdate({ name: ' Baru ' })).toEqual({ ok: true, value: { name: 'Baru' } });
    expect(validateProjectUpdate({ description: '' })).toEqual({
      ok: true,
      value: { description: null },
    });
  });

  it('menolak bila tidak ada field yang dikirim', () => {
    const result = validateProjectUpdate({});
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fields._form).toBeDefined();
  });

  it('menolak nama kosong pada update', () => {
    const result = validateProjectUpdate({ name: '  ' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fields.name).toBe('Nama proyek wajib diisi.');
  });
});

describe('projectNameKey', () => {
  it('menormalkan trim dan huruf kecil', () => {
    expect(projectNameKey('  Aplikasi KASIR ')).toBe('aplikasi kasir');
  });
});

describe('projectProgress', () => {
  it('mengembalikan "Belum ada tugas" saat total 0', () => {
    expect(projectProgress(0, 0)).toEqual({
      total: 0,
      done: 0,
      percent: null,
      label: 'Belum ada tugas',
    });
  });

  it('membulatkan persentase ke bilangan bulat terdekat', () => {
    expect(projectProgress(1, 3)).toEqual({ total: 3, done: 1, percent: 33, label: '33%' });
    expect(projectProgress(2, 3)).toEqual({ total: 3, done: 2, percent: 67, label: '67%' });
    expect(projectProgress(3, 3)).toEqual({ total: 3, done: 3, percent: 100, label: '100%' });
    expect(projectProgress(0, 5)).toEqual({ total: 5, done: 0, percent: 0, label: '0%' });
  });

  it('menjaga done dalam rentang 0..total', () => {
    expect(projectProgress(9, 4).done).toBe(4);
    expect(projectProgress(-2, 4).done).toBe(0);
  });
});
