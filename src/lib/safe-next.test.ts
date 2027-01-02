import { describe, expect, it } from 'vitest';
import { firstParam, safeNextPath } from './safe-next';

describe('safeNextPath', () => {
  it('allows internal paths with query and hash', () => {
    expect(safeNextPath('/invitation')).toBe('/invitation');
    expect(safeNextPath(' /projects?filter=active#top ')).toBe('/projects?filter=active#top');
  });

  it('rejects external URLs, protocol-relative URLs, and backslashes', () => {
    expect(safeNextPath('https://evil.example/invitation')).toBeNull();
    expect(safeNextPath('//evil.example/invitation')).toBeNull();
    expect(safeNextPath('/\\evil.example')).toBeNull();
    expect(safeNextPath('javascript:alert(1)')).toBeNull();
    expect(safeNextPath('invitation')).toBeNull();
  });

  it('rejects control characters and non-string values', () => {
    expect(safeNextPath('/projects\nSet-Cookie: x=1')).toBeNull();
    expect(safeNextPath('/projects\u0000')).toBeNull();
    expect(safeNextPath(null)).toBeNull();
    expect(safeNextPath(undefined)).toBeNull();
    expect(safeNextPath(['/projects'])).toBeNull();
  });

  it('rejects targets pointing to the sign-in, registration, and API pages to avoid loops', () => {
    expect(safeNextPath('/login')).toBeNull();
    expect(safeNextPath('/login?next=/projects')).toBeNull();
    expect(safeNextPath('/register')).toBeNull();
    expect(safeNextPath('/api/teams')).toBeNull();
    expect(safeNextPath('/api/invitations/accept')).toBeNull();
  });

  it('normalizes the path before checking the deny list', () => {
    expect(safeNextPath('/login/../invitation')).toBe('/invitation');
    expect(safeNextPath('/invitation?next=%2Flogin')).toBe('/invitation?next=%2Flogin');
  });
});

describe('firstParam', () => {
  it('takes the first value from an array or string', () => {
    expect(firstParam('abc')).toBe('abc');
    expect(firstParam(['abc', 'def'])).toBe('abc');
    expect(firstParam([])).toBeNull();
    expect(firstParam(undefined)).toBeNull();
  });
});
