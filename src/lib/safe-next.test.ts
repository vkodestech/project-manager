import { describe, expect, it } from 'vitest';
import { firstParam, safeNextPath } from './safe-next';

describe('safeNextPath', () => {
  it('mengizinkan path internal beserta query dan hash', () => {
    expect(safeNextPath('/undangan')).toBe('/undangan');
    expect(safeNextPath(' /proyek?filter=aktif#atas ')).toBe('/proyek?filter=aktif#atas');
  });

  it('menolak URL eksternal, protocol-relative, dan backslash', () => {
    expect(safeNextPath('https://evil.example/undangan')).toBeNull();
    expect(safeNextPath('//evil.example/undangan')).toBeNull();
    expect(safeNextPath('/\\evil.example')).toBeNull();
    expect(safeNextPath('javascript:alert(1)')).toBeNull();
    expect(safeNextPath('undangan')).toBeNull();
  });

  it('menolak karakter kontrol dan nilai bukan string', () => {
    expect(safeNextPath('/proyek\nSet-Cookie: x=1')).toBeNull();
    expect(safeNextPath('/proyek\u0000')).toBeNull();
    expect(safeNextPath(null)).toBeNull();
    expect(safeNextPath(undefined)).toBeNull();
    expect(safeNextPath(['/proyek'])).toBeNull();
  });

  it('menolak tujuan ke halaman masuk, daftar, dan API agar tidak terjadi loop', () => {
    expect(safeNextPath('/masuk')).toBeNull();
    expect(safeNextPath('/masuk?next=/proyek')).toBeNull();
    expect(safeNextPath('/daftar')).toBeNull();
    expect(safeNextPath('/api/teams')).toBeNull();
    expect(safeNextPath('/api/invitations/terima')).toBeNull();
  });

  it('menormalkan path sebelum memeriksa daftar tolak', () => {
    expect(safeNextPath('/masuk/../undangan')).toBe('/undangan');
    expect(safeNextPath('/undangan?next=%2Fmasuk')).toBe('/undangan?next=%2Fmasuk');
  });
});

describe('firstParam', () => {
  it('mengambil nilai pertama dari array dan string', () => {
    expect(firstParam('abc')).toBe('abc');
    expect(firstParam(['abc', 'def'])).toBe('abc');
    expect(firstParam([])).toBeNull();
    expect(firstParam(undefined)).toBeNull();
  });
});
