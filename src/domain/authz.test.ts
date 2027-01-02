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

describe('cross-team data isolation', () => {
  it('team A members may access team A resources', () => {
    expect(canAccessTeamResource(memberA, resourceTeamA)).toBe(true);
    expect(assertTeamAccess(memberA, resourceTeamA)).toBe(memberA);
  });

  it('team A users are DENIED team B resources (even as ADMIN)', () => {
    expect(canAccessTeamResource(adminA, resourceTeamB)).toBe(false);
    expect(() => assertTeamAccess(adminA, resourceTeamB)).toThrow(TeamAccessDeniedError);
    expect(() => assertTeamAccess(memberA, resourceTeamB)).toThrow(TeamAccessDeniedError);
  });

  it('team B users are DENIED team A resources', () => {
    expect(() => assertTeamAccess(adminB, resourceTeamA)).toThrow(TeamAccessDeniedError);
    expect(() => assertTeamAccess(memberB, resourceTeamA)).toThrow(TeamAccessDeniedError);
  });

  it('rejects users without membership (null/undefined)', () => {
    expect(canAccessTeamResource(null, resourceTeamA)).toBe(false);
    expect(canAccessTeamResource(undefined, resourceTeamA)).toBe(false);
    expect(() => assertTeamAccess(null, resourceTeamA)).toThrow(TeamAccessDeniedError);
    expect(() => assertTeamAccess(undefined, resourceTeamA)).toThrow(TeamAccessDeniedError);
  });

  it('rejects a resource whose teamId differs from the scoped team', () => {
    // Scenario: a project fetched by id without a team filter turns out to belong to team B.
    expect(() => assertResourceInTeam(resourceTeamB, TEAM_A)).toThrow(TeamAccessDeniedError);
    expect(() => assertResourceInTeam(resourceTeamA, TEAM_A)).not.toThrow();
  });

  it('error codes are consistent and do not leak resource details', () => {
    try {
      assertTeamAccess(adminA, resourceTeamB);
      expect.unreachable('should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(TeamAccessDeniedError);
      if (error instanceof TeamAccessDeniedError) {
        expect(error.code).toBe('TEAM_ACCESS_DENIED');
        expect(error.message).not.toContain(TEAM_B);
      }
    }
  });
});

describe('role-based action isolation (ADMIN vs MEMBER)', () => {
  it('team A ADMIN may invite to team A, team A MEMBER may not', () => {
    expect(assertCanInviteMember(adminA, TEAM_A)).toBe(adminA);
    expect(() => assertCanInviteMember(memberA, TEAM_A)).toThrow(TeamAccessDeniedError);
  });

  it('team A ADMIN may not invite to team B', () => {
    expect(() => assertCanInviteMember(adminA, TEAM_B)).toThrow(TeamAccessDeniedError);
  });

  it('assertTeamRole only allows permitted roles on the same team', () => {
    expect(assertTeamRole(adminA, resourceTeamA, ['ADMIN'])).toBe(adminA);
    expect(() => assertTeamRole(memberA, resourceTeamA, ['ADMIN'])).toThrow(TeamAccessDeniedError);
    expect(() => assertTeamRole(adminB, resourceTeamA, ['ADMIN'])).toThrow(TeamAccessDeniedError);
    expect(assertTeamRole(memberA, resourceTeamA, ['ADMIN', 'MEMBER'])).toBe(memberA);
  });

  it('hasTeamRole returns false across teams', () => {
    expect(hasTeamRole(adminA, resourceTeamA, ['ADMIN'])).toBe(true);
    expect(hasTeamRole(adminA, resourceTeamB, ['ADMIN'])).toBe(false);
    expect(hasTeamRole(null, resourceTeamA, ['ADMIN'])).toBe(false);
  });
});

describe('resolveTeamScope (repository query scope)', () => {
  it('returns the teamId filter of the membership', () => {
    expect(resolveTeamScope(memberA, TEAM_A)).toEqual({ teamId: TEAM_A });
  });

  it('throws when the requested teamId differs from the user team', () => {
    expect(() => resolveTeamScope(adminA, TEAM_B)).toThrow(TeamAccessDeniedError);
    expect(() => resolveTeamScope(null, TEAM_A)).toThrow(TeamAccessDeniedError);
  });
});
