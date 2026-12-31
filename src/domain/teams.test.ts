import { describe, expect, it } from 'vitest';
import {
  canLeaveTeam,
  canRemoveTeamMember,
  changeMemberRole,
  leaveTeam,
  removeTeamMember,
  TEAM_POLICY_MESSAGES,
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
  it('mengizinkan anggota biasa keluar', () => {
    expect(canLeaveTeam(soleAdmin, 'u-member')).toEqual({ allowed: true });
  });

  it('menolak ADMIN terakhir keluar', () => {
    expect(canLeaveTeam(soleAdmin, 'u-admin')).toEqual({
      allowed: false,
      code: 'LAST_ADMIN',
      message: TEAM_POLICY_MESSAGES.LAST_ADMIN_LEAVE,
    });
  });

  it('mengizinkan admin keluar bila masih ada admin lain', () => {
    expect(canLeaveTeam(twoAdmins, 'u-admin-1')).toEqual({ allowed: true });
    expect(canLeaveTeam(twoAdmins, 'u-admin-2')).toEqual({ allowed: true });
  });

  it('menolak pengguna yang bukan anggota tim', () => {
    expect(canLeaveTeam(soleAdmin, 'u-outsider')).toEqual({
      allowed: false,
      code: 'NOT_A_MEMBER',
      message: TEAM_POLICY_MESSAGES.NOT_A_MEMBER,
    });
  });

  it('menolak keluar dari tim tanpa anggota', () => {
    const result = canLeaveTeam([], 'u-admin');
    expect(result.allowed).toBe(false);
    if (!result.allowed) expect(result.code).toBe('NOT_A_MEMBER');
  });
});

describe('leaveTeam', () => {
  it('mengembalikan daftar anggota tanpa pengguna yang keluar', () => {
    const result = leaveTeam(twoAdmins, 'u-admin-1');
    expect(result).toEqual({
      ok: true,
      members: [
        { userId: 'u-admin-2', role: 'ADMIN' },
        { userId: 'u-member', role: 'MEMBER' },
      ],
    });
  });

  it('tidak mengubah input saat menolak admin terakhir', () => {
    const snapshot = structuredClone(soleAdmin);
    const result = leaveTeam(soleAdmin, 'u-admin');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('LAST_ADMIN');
    expect(soleAdmin).toEqual(snapshot);
  });
});

describe('removeTeamMember', () => {
  it('mengizinkan admin menghapus anggota biasa', () => {
    const result = removeTeamMember(soleAdmin, 'u-member');
    expect(result).toEqual({ ok: true, members: [{ userId: 'u-admin', role: 'ADMIN' }] });
  });

  it('menolak menghapus ADMIN terakhir, termasuk diri sendiri', () => {
    const result = removeTeamMember(soleAdmin, 'u-admin');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('LAST_ADMIN');
      expect(result.message).toBe(TEAM_POLICY_MESSAGES.LAST_ADMIN_REMOVE);
    }
  });

  it('menolak menghapus admin bila hanya tersisa satu admin', () => {
    // u-admin-1 sudah keluar lebih dulu -> u-admin-2 menjadi admin terakhir.
    const afterLeave = leaveTeam(twoAdmins, 'u-admin-1');
    expect(afterLeave.ok).toBe(true);
    if (!afterLeave.ok) return;

    expect(canRemoveTeamMember(afterLeave.members, 'u-admin-2').allowed).toBe(false);
    expect(removeTeamMember(afterLeave.members, 'u-admin-2').ok).toBe(false);

    // u-member tetap boleh dihapus.
    expect(removeTeamMember(afterLeave.members, 'u-member').ok).toBe(true);
  });

  it('menolak target yang bukan anggota', () => {
    const result = removeTeamMember(membersOnly, 'u-ghost');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('NOT_A_MEMBER');
  });
});

describe('changeMemberRole (transfer admin)', () => {
  it('mengizinkan promosi anggota menjadi ADMIN', () => {
    const result = changeMemberRole(soleAdmin, 'u-member', 'ADMIN');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.members.filter((m) => m.role === 'ADMIN')).toHaveLength(2);
    }
  });

  it('setelah promosi, admin lama boleh keluar dan tersisa satu admin', () => {
    const promoted = changeMemberRole(soleAdmin, 'u-member', 'ADMIN');
    expect(promoted.ok).toBe(true);
    if (!promoted.ok) return;

    const left = leaveTeam(promoted.members, 'u-admin');
    expect(left.ok).toBe(true);
    if (!left.ok) return;
    expect(left.members).toEqual([{ userId: 'u-member', role: 'ADMIN' }]);
    expect(canLeaveTeam(left.members, 'u-member').allowed).toBe(false);
  });

  it('menolak menurunkan ADMIN terakhir menjadi MEMBER', () => {
    const result = changeMemberRole(soleAdmin, 'u-admin', 'MEMBER');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('LAST_ADMIN');
      expect(result.message).toBe(TEAM_POLICY_MESSAGES.LAST_ADMIN_DEMOTE);
    }
  });

  it('mengizinkan admin turun peran bila masih ada admin lain', () => {
    const result = changeMemberRole(twoAdmins, 'u-admin-1', 'MEMBER');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.members.filter((m) => m.role === 'ADMIN')).toHaveLength(1);
    }
  });

  it('menolak target yang bukan anggota', () => {
    const result = changeMemberRole(soleAdmin, 'u-ghost', 'ADMIN');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('NOT_A_MEMBER');
  });
});
