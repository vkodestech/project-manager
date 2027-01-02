import { describe, expect, it } from 'vitest';
import {
  canLeaveTeam,
  canRemoveTeamMember,
  changeMemberRole,
  leaveTeam,
  removeTeamMember,
  TEAM_NAME_MAX,
  TEAM_POLICY_MESSAGES,
  teamSlugBase,
  validateTeamMemberCreate,
  validateTeamName,
  type TeamMember,
} from './teams';

const soleAdmin: TeamMember[] = [
  { userId: 'u-admin', role: 'ADMIN' },
  { userId: 'u-member', role: 'MEMBER' },
];

const twoAdmins: TeamMember[] = [
  { userId: 'u-admin-1', role: 'ADMIN' },
  { userId: 'u-admin-2', role: 'ADMIN' },
  { userId: 'u-member', role: 'MEMBER' },
];

const membersOnly: TeamMember[] = [
  { userId: 'u-1', role: 'MEMBER' },
  { userId: 'u-2', role: 'MEMBER' },
];

describe('canLeaveTeam', () => {
  it('allows a regular member to leave', () => {
    expect(canLeaveTeam(soleAdmin, 'u-member')).toEqual({ allowed: true });
  });

  it('refuses to let the last ADMIN leave', () => {
    expect(canLeaveTeam(soleAdmin, 'u-admin')).toEqual({
      allowed: false,
      code: 'LAST_ADMIN',
      message: TEAM_POLICY_MESSAGES.LAST_ADMIN_LEAVE,
    });
  });

  it('allows an admin to leave when another admin remains', () => {
    expect(canLeaveTeam(twoAdmins, 'u-admin-1')).toEqual({ allowed: true });
    expect(canLeaveTeam(twoAdmins, 'u-admin-2')).toEqual({ allowed: true });
  });

  it('refuses a user who is not a member of the team', () => {
    expect(canLeaveTeam(soleAdmin, 'u-outsider')).toEqual({
      allowed: false,
      code: 'NOT_A_MEMBER',
      message: TEAM_POLICY_MESSAGES.NOT_A_MEMBER,
    });
  });

  it('refuses leaving a team with no members', () => {
    const result = canLeaveTeam([], 'u-admin');
    expect(result.allowed).toBe(false);
    if (!result.allowed) expect(result.code).toBe('NOT_A_MEMBER');
  });
});

describe('leaveTeam', () => {
  it('returns the member list without the user who left', () => {
    const result = leaveTeam(twoAdmins, 'u-admin-1');
    expect(result).toEqual({
      ok: true,
      members: [
        { userId: 'u-admin-2', role: 'ADMIN' },
        { userId: 'u-member', role: 'MEMBER' },
      ],
    });
  });

  it('does not modify the input when refusing the last admin', () => {
    const snapshot = structuredClone(soleAdmin);
    const result = leaveTeam(soleAdmin, 'u-admin');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('LAST_ADMIN');
    expect(soleAdmin).toEqual(snapshot);
  });
});

describe('removeTeamMember', () => {
  it('allows an admin to remove a regular member', () => {
    const result = removeTeamMember(soleAdmin, 'u-member');
    expect(result).toEqual({ ok: true, members: [{ userId: 'u-admin', role: 'ADMIN' }] });
  });

  it('refuses to remove the last ADMIN, including themselves', () => {
    const result = removeTeamMember(soleAdmin, 'u-admin');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('LAST_ADMIN');
      expect(result.message).toBe(TEAM_POLICY_MESSAGES.LAST_ADMIN_REMOVE);
    }
  });

  it('refuses to remove an admin when only one admin remains', () => {
    // u-admin-1 already left -> u-admin-2 becomes the last admin.
    const afterLeave = leaveTeam(twoAdmins, 'u-admin-1');
    expect(afterLeave.ok).toBe(true);
    if (!afterLeave.ok) return;

    expect(canRemoveTeamMember(afterLeave.members, 'u-admin-2').allowed).toBe(false);
    expect(removeTeamMember(afterLeave.members, 'u-admin-2').ok).toBe(false);

    // u-member may still be removed.
    expect(removeTeamMember(afterLeave.members, 'u-member').ok).toBe(true);
  });

  it('refuses a target who is not a member', () => {
    const result = removeTeamMember(membersOnly, 'u-ghost');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('NOT_A_MEMBER');
  });
});

describe('changeMemberRole (admin transfer)', () => {
  it('allows promoting a member to ADMIN', () => {
    const result = changeMemberRole(soleAdmin, 'u-member', 'ADMIN');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.members.filter((m) => m.role === 'ADMIN')).toHaveLength(2);
    }
  });

  it('after promotion, the old admin may leave and one admin remains', () => {
    const promoted = changeMemberRole(soleAdmin, 'u-member', 'ADMIN');
    expect(promoted.ok).toBe(true);
    if (!promoted.ok) return;

    const left = leaveTeam(promoted.members, 'u-admin');
    expect(left.ok).toBe(true);
    if (!left.ok) return;
    expect(left.members).toEqual([{ userId: 'u-member', role: 'ADMIN' }]);
    expect(canLeaveTeam(left.members, 'u-member').allowed).toBe(false);
  });

  it('refuses to demote the last ADMIN to MEMBER', () => {
    const result = changeMemberRole(soleAdmin, 'u-admin', 'MEMBER');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('LAST_ADMIN');
      expect(result.message).toBe(TEAM_POLICY_MESSAGES.LAST_ADMIN_DEMOTE);
    }
  });

  it('allows an admin to step down when another admin remains', () => {
    const result = changeMemberRole(twoAdmins, 'u-admin-1', 'MEMBER');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.members.filter((m) => m.role === 'ADMIN')).toHaveLength(1);
    }
  });

  it('refuses a target who is not a member', () => {
    const result = changeMemberRole(soleAdmin, 'u-ghost', 'ADMIN');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('NOT_A_MEMBER');
  });
});

describe('validateTeamName (create/rename workspace)', () => {
  it('trims and collapses whitespace', () => {
    expect(validateTeamName('  Product   Team  ')).toEqual({ ok: true, name: 'Product Team' });
  });

  it('accepts a name at the maximum length', () => {
    const name = 'a'.repeat(TEAM_NAME_MAX);
    expect(validateTeamName(name)).toEqual({ ok: true, name });
  });

  it('rejects missing, non-string, empty, and overlong names', () => {
    expect(validateTeamName(undefined)).toEqual({ ok: false, message: 'Team name is required.' });
    expect(validateTeamName(42)).toEqual({ ok: false, message: 'Team name is required.' });
    expect(validateTeamName('   ')).toEqual({ ok: false, message: 'Team name is required.' });
    expect(validateTeamName('a'.repeat(TEAM_NAME_MAX + 1))).toEqual({
      ok: false,
      message: `Team name must be at most ${TEAM_NAME_MAX} characters.`,
    });
  });
});

describe('teamSlugBase', () => {
  it('builds a lowercase hyphenated slug and falls back to team', () => {
    expect(teamSlugBase('  Café Ops Team! ')).toBe('cafe-ops-team');
    expect(teamSlugBase('!!!')).toBe('team');
  });
});

describe('validateTeamMemberCreate (add member manually)', () => {
  it('normalizes name and email and accepts a valid role', () => {
    expect(
      validateTeamMemberCreate({
        name: '  Siti Aminah  ',
        email: '  Siti@Example.COM ',
        password: 'Secret12345!',
        role: 'MEMBER',
      }),
    ).toEqual({
      ok: true,
      value: {
        name: 'Siti Aminah',
        email: 'siti@example.com',
        password: 'Secret12345!',
        role: 'MEMBER',
        divisionId: null,
      },
    });
  });

  it('accepts the ADMIN role', () => {
    const result = validateTeamMemberCreate({
      name: 'New Admin',
      email: 'new.admin@example.com',
      password: 'Secret12345!',
      role: 'ADMIN',
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.role).toBe('ADMIN');
  });

  it('collects errors for invalid name, email, password, and role', () => {
    const result = validateTeamMemberCreate({
      name: '   ',
      email: 'not-an-email',
      password: 'short',
      role: 'OWNER',
    });
    expect(result).toEqual({
      ok: false,
      fields: {
        name: 'Name is required.',
        email: 'Invalid email format.',
        password: 'Password must be at least 8 characters.',
        role: 'Role must be Admin or Member.',
      },
    });
  });

  it('rejects empty input', () => {
    const result = validateTeamMemberCreate({});
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.fields).sort()).toEqual(['email', 'name', 'password', 'role']);
    }
  });
});
