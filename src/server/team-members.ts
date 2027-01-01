import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import type { TeamRole } from '@/domain/authz';
import {
  changeMemberRole as decideChangeMemberRole,
  leaveTeam as decideLeaveTeam,
  removeTeamMember as decideRemoveTeamMember,
} from '@/domain/teams';
import { listTeamMembers, type TeamMemberSummary } from './tasks';

/**
 * Kunci advisory transaksi per tim agar semua perubahan keanggotaan
 * (ubah peran, hapus, keluar) berjalan berurutan. Dengan begitu invarian
 * "minimal satu ADMIN" tidak bisa dilewati dua permintaan bersamaan.
 */
export async function lockTeam(tx: Prisma.TransactionClient, teamId: string): Promise<void> {
  const key = `team:${teamId}`;
  await tx.$queryRaw`SELECT 1::int AS ok FROM (SELECT pg_advisory_xact_lock(hashtext(${key}))) AS _lock`;
}

export type MemberMutationResult =
  | { readonly ok: true; readonly members: TeamMemberSummary[] }
  | { readonly ok: false; readonly code: 'NOT_FOUND' | 'LAST_ADMIN'; readonly message: string };

async function membersForUpdate(
  tx: Prisma.TransactionClient,
  teamId: string,
): Promise<Array<{ readonly userId: string; readonly role: TeamRole }>> {
  return tx.teamMembership.findMany({
    where: { teamId },
    select: { userId: true, role: true },
  });
}

function policyFailure(code: 'NOT_A_MEMBER' | 'LAST_ADMIN', message: string): MemberMutationResult {
  if (code === 'NOT_A_MEMBER') {
    return { ok: false, code: 'NOT_FOUND', message: 'Anggota tidak ditemukan.' };
  }
  return { ok: false, code: 'LAST_ADMIN', message };
}

/** Ubah peran anggota (ADMIN ↔ MEMBER) dengan aturan ADMIN terakhir. */
export async function changeTeamMemberRole(
  teamId: string,
  targetUserId: string,
  newRole: TeamRole,
): Promise<MemberMutationResult> {
  const result = await prisma.$transaction(async (tx) => {
    await lockTeam(tx, teamId);
    const members = await membersForUpdate(tx, teamId);
    const decision = decideChangeMemberRole(members, targetUserId, newRole);
    if (!decision.ok) return policyFailure(decision.code, decision.message);

    const target = members.find((member) => member.userId === targetUserId);
    if (target && target.role !== newRole) {
      const updated = await tx.teamMembership.updateMany({
        where: { teamId, userId: targetUserId },
        data: { role: newRole },
      });
      if (updated.count === 0) {
        return policyFailure('NOT_A_MEMBER', 'Anggota tidak ditemukan.');
      }
    }
    return { ok: true as const };
  });

  if (!result.ok) return result;
  return { ok: true, members: await listTeamMembers(teamId) };
}

/** Hapus anggota dari tim (dipakai ADMIN; untuk diri sendiri sebaiknya lewat leave). */
export async function removeTeamMemberFromTeam(
  teamId: string,
  targetUserId: string,
): Promise<MemberMutationResult> {
  const result = await prisma.$transaction(async (tx) => {
    await lockTeam(tx, teamId);
    const members = await membersForUpdate(tx, teamId);
    const decision = decideRemoveTeamMember(members, targetUserId);
    if (!decision.ok) return policyFailure(decision.code, decision.message);

    const deleted = await tx.teamMembership.deleteMany({
      where: { teamId, userId: targetUserId },
    });
    if (deleted.count === 0) {
      return policyFailure('NOT_A_MEMBER', 'Anggota tidak ditemukan.');
    }
    return { ok: true as const };
  });

  if (!result.ok) return result;
  return { ok: true, members: await listTeamMembers(teamId) };
}

/** Keluar dari tim (semua anggota; ADMIN terakhir ditolak). */
export async function leaveTeamForUser(
  teamId: string,
  userId: string,
): Promise<MemberMutationResult> {
  const result = await prisma.$transaction(async (tx) => {
    await lockTeam(tx, teamId);
    const members = await membersForUpdate(tx, teamId);
    const decision = decideLeaveTeam(members, userId);
    if (!decision.ok) return policyFailure(decision.code, decision.message);

    const deleted = await tx.teamMembership.deleteMany({
      where: { teamId, userId },
    });
    if (deleted.count === 0) {
      return policyFailure('NOT_A_MEMBER', 'Anggota tidak ditemukan.');
    }
    return { ok: true as const };
  });

  if (!result.ok) return result;
  return { ok: true, members: await listTeamMembers(teamId) };
}
