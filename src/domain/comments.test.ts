import { describe, expect, it } from 'vitest';
import {
  COMMENT_BODY_MAX,
  canDeleteComment,
  formatCommentTime,
  sortComments,
  validateCommentCreate,
} from './comments';

describe('validateCommentCreate', () => {
  it('accepts comment text and trims surrounding whitespace', () => {
    expect(validateCommentCreate({ body: '  Ready to present tomorrow  ' })).toEqual({
      ok: true,
      value: { body: 'Ready to present tomorrow' },
    });
  });

  it('accepts text of exactly 2000 characters', () => {
    const body = 'a'.repeat(COMMENT_BODY_MAX);
    expect(validateCommentCreate({ body })).toEqual({ ok: true, value: { body } });
  });

  it('rejects empty text, non-strings, and text over 2000 characters', () => {
    for (const body of ['', '   ', null, undefined, 42, ['x']]) {
      const result = validateCommentCreate({ body });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.fields.body).toBe('Comment text is required.');
    }
    const tooLong = validateCommentCreate({ body: 'a'.repeat(COMMENT_BODY_MAX + 1) });
    expect(tooLong.ok).toBe(false);
    if (!tooLong.ok) expect(tooLong.fields.body).toContain('2000');
  });
});

describe('canDeleteComment', () => {
  const admin = { userId: 'u-admin', role: 'ADMIN' as const };
  const member = { userId: 'u-member', role: 'MEMBER' as const };
  const other = { userId: 'u-other', role: 'MEMBER' as const };

  it('ADMIN can delete anyone\'s comment', () => {
    expect(canDeleteComment({ authorId: 'u-member' }, admin)).toBe(true);
    expect(canDeleteComment({ authorId: 'u-admin' }, admin)).toBe(true);
  });

  it('MEMBER can only delete their own comment', () => {
    expect(canDeleteComment({ authorId: 'u-member' }, member)).toBe(true);
    expect(canDeleteComment({ authorId: 'u-admin' }, member)).toBe(false);
    expect(canDeleteComment({ authorId: 'u-member' }, other)).toBe(false);
  });
});

describe('sortComments', () => {
  it('sorts chronologically ascending with id as tie-breaker', () => {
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
  it('formats time in English (Asia/Jakarta time zone)', () => {
    expect(formatCommentTime('2026-12-31T07:05:00.000Z')).toBe('31 Dec 2026, 14:05');
    expect(formatCommentTime('2026-12-31T17:00:00.000Z')).toBe('1 Jan 2027, 00:00');
  });

  it('returns a dash for invalid times', () => {
    expect(formatCommentTime('not-a-time')).toBe('-');
  });
});
