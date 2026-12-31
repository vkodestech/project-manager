import { describe, expect, it } from 'vitest';
import {
  assertCanInviteMember,
  assertResourceInTeam,
  assertTeamAccess,
  assertTeamRole,
  canAccessTeamResource,
  hasTeamRole,
  resolveTeamScope,
  TeamAccessDeniedError,
  type TeamMembership,
} from './authz';

const TEAM_A = 'team-a';
const TEAM_B = 'team-b';

const adminA: TeamMembership = { teamId: TEAM_A, userId: 'user-admin-a', role: 'ADMIN' };
const memberA: TeamMembership = { teamId: TEAM_A, userId: 'user-member-a', role: 'MEMBER' };
const adminB: TeamMembership = { teamId: TEAM_B, userId: 'user-admin-b', role: 'ADMIN' };
const memberB: TeamMembership = { teamId: TEAM_B, userId: 'user-member-b', role: 'MEMBER' };

const resourceTeamA = { teamId: TEAM_A };
const resourceTeamB = { teamId: TEAM_B };

describe('isolasi data antar-tim', () => {
  it('anggota tim A boleh mengakses resource tim A', () => {
    expect(canAccessTeamResource(memberA, resourceTeamA)).toBe(true);
    expect(assertTeamAccess(memberA, resourceTeamA)).toBe(memberA);
  });

  it('pengguna tim A DITOLAK untuk resource tim B (walau ADMIN)', () => {
    expect(canAccessTeamResource(adminA, resourceTeamB)).toBe(false);
    expect(() => assertTeamAccess(adminA, resourceTeamB)).toThrow(TeamAccessDeniedError);
    expect(() => assertTeamAccess(memberA, resourceTeamB)).toThrow(TeamAccessDeniedError);
  });

  it('pengguna tim B DITOLAK untuk resource tim A', () => {
    expect(() => assertTeamAccess(adminB, resourceTeamA)).toThrow(TeamAccessDeniedError);
    expect(() => assertTeamAccess(memberB, resourceTeamA)).toThrow(TeamAccessDeniedError);
  });

  it('menolak pengguna tanpa keanggotaan (null/undefined)', () => {
    expect(canAccessTeamResource(null, resourceTeamA)).toBe(false);
    expect(canAccessTeamResource(undefined, resourceTeamA)).toBe(false);
    expect(() => assertTeamAccess(null, resourceTeamA)).toThrow(TeamAccessDeniedError);
    expect(() => assertTeamAccess(undefined, resourceTeamA)).toThrow(TeamAccessDeniedError);
  });

  it('menolak resource yang teamId-nya berbeda dari tim yang di-scope', () => {
    // Skenario: project diambil lewat id tanpa filter tim, ternyata milik tim B.
    expect(() => assertResourceInTeam(resourceTeamB, TEAM_A)).toThrow(TeamAccessDeniedError);
    expect(() => assertResourceInTeam(resourceTeamA, TEAM_A)).not.toThrow();
  });

  it('kode error konsisten dan tidak membocorkan detail resource', () => {
    try {
      assertTeamAccess(adminA, resourceTeamB);
      expect.unreachable('seharusnya melempar');
    } catch (error) {
      expect(error).toBeInstanceOf(TeamAccessDeniedError);
      if (error instanceof TeamAccessDeniedError) {
        expect(error.code).toBe('TEAM_ACCESS_DENIED');
        expect(error.message).not.toContain(TEAM_B);
      }
    }
  });
});

describe('isolasi aksi berbasis peran (ADMIN vs MEMBER)', () => {
  it('ADMIN tim A boleh mengundang di tim A, MEMBER tim A tidak', () => {
    expect(assertCanInviteMember(adminA, TEAM_A)).toBe(adminA);
    expect(() => assertCanInviteMember(memberA, TEAM_A)).toThrow(TeamAccessDeniedError);
  });

  it('ADMIN tim A tidak boleh mengundang di tim B', () => {
    expect(() => assertCanInviteMember(adminA, TEAM_B)).toThrow(TeamAccessDeniedError);
  });

  it('assertTeamRole hanya meloloskan peran yang diizinkan pada tim yang sama', () => {
    expect(assertTeamRole(adminA, resourceTeamA, ['ADMIN'])).toBe(adminA);
    expect(() => assertTeamRole(memberA, resourceTeamA, ['ADMIN'])).toThrow(TeamAccessDeniedError);
    expect(() => assertTeamRole(adminB, resourceTeamA, ['ADMIN'])).toThrow(TeamAccessDeniedError);
    expect(assertTeamRole(memberA, resourceTeamA, ['ADMIN', 'MEMBER'])).toBe(memberA);
  });

  it('hasTeamRole mengembalikan false untuk lintas tim', () => {
    expect(hasTeamRole(adminA, resourceTeamA, ['ADMIN'])).toBe(true);
    expect(hasTeamRole(adminA, resourceTeamB, ['ADMIN'])).toBe(false);
    expect(hasTeamRole(null, resourceTeamA, ['ADMIN'])).toBe(false);
  });
});

describe('resolveTeamScope (scope query repository)', () => {
  it('mengembalikan filter teamId milik keanggotaan', () => {
    expect(resolveTeamScope(memberA, TEAM_A)).toEqual({ teamId: TEAM_A });
  });

  it('melempar bila teamId yang diminta berbeda dari tim pengguna', () => {
    expect(() => resolveTeamScope(adminA, TEAM_B)).toThrow(TeamAccessDeniedError);
    expect(() => resolveTeamScope(null, TEAM_A)).toThrow(TeamAccessDeniedError);
  });
});
