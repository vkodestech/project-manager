import { describe, expect, it } from 'vitest';
import {
  COMMENT_BODY_MAX,
  canDeleteComment,
  formatCommentTime,
  sortComments,
  validateCommentCreate,
} from './comments';

describe('validateCommentCreate', () => {
  it('menerima teks komentar dan memangkas spasi tepi', () => {
    expect(validateCommentCreate({ body: '  Siap presentasi besok  ' })).toEqual({
      ok: true,
      value: { body: 'Siap presentasi besok' },
    });
  });

  it('menerima teks tepat 2000 karakter', () => {
    const body = 'a'.repeat(COMMENT_BODY_MAX);
    expect(validateCommentCreate({ body })).toEqual({ ok: true, value: { body } });
  });

  it('menolak teks kosong, bukan string, dan lebih dari 2000 karakter', () => {
    for (const body of ['', '   ', null, undefined, 42, ['x']]) {
      const result = validateCommentCreate({ body });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.fields.body).toBe('Teks komentar wajib diisi.');
    }
    const tooLong = validateCommentCreate({ body: 'a'.repeat(COMMENT_BODY_MAX + 1) });
    expect(tooLong.ok).toBe(false);
    if (!tooLong.ok) expect(tooLong.fields.body).toContain('2000');
  });
});

describe('canDeleteComment', () => {
  const admin = { userId: 'u-admin', role: 'ADMIN' as const };
  const member = { userId: 'u-member', role: 'MEMBER' as const };
  const other = { userId: 'u-lain', role: 'MEMBER' as const };

  it('ADMIN dapat menghapus komentar siapa pun', () => {
    expect(canDeleteComment({ authorId: 'u-member' }, admin)).toBe(true);
    expect(canDeleteComment({ authorId: 'u-admin' }, admin)).toBe(true);
  });

  it('MEMBER hanya dapat menghapus komentarnya sendiri', () => {
    expect(canDeleteComment({ authorId: 'u-member' }, member)).toBe(true);
    expect(canDeleteComment({ authorId: 'u-admin' }, member)).toBe(false);
    expect(canDeleteComment({ authorId: 'u-member' }, other)).toBe(false);
  });
});

describe('sortComments', () => {
  it('mengurutkan kronologis menaik dengan id sebagai tie-breaker', () => {
    const input = [
      { id: 'c', createdAt: '2026-12-31T08:00:00.000Z' },
      { id: 'b', createdAt: '2026-12-31T07:00:00.000Z' },
      { id: 'a', createdAt: '2026-12-31T07:00:00.000Z' },
    ];
    expect(sortComments(input).map((item) => item.id)).toEqual(['a', 'b', 'c']);
    expect(input.map((item) => item.id)).toEqual(['c', 'b', 'a']);
  });
});

describe('formatCommentTime', () => {
  it('memformat waktu ke id-ID zona Asia/Jakarta', () => {
    expect(formatCommentTime('2026-12-31T07:05:00.000Z')).toBe('31 Des 2026, 14.05');
    expect(formatCommentTime('2026-12-31T17:00:00.000Z')).toBe('1 Jan 2027, 00.00');
  });

  it('mengembalikan tanda strip untuk waktu tidak valid', () => {
    expect(formatCommentTime('bukan-waktu')).toBe('-');
  });
});
