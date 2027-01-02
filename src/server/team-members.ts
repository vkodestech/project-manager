import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import { hashPassword } from '@/lib/password';
import type { TeamRole } from '@/domain/authz';
import { normalizeEmail } from '@/domain/invitations';
import {
  changeMemberRole as decideChangeMemberRole,
  leaveTeam as decideLeaveTeam,
  removeTeamMember as decideRemoveTeamMember,
} from '@/domain/teams';
import { errorCodeOf } from './logger';
import { listTeamMembers, type TeamMemberSummary } from './tasks';

/**
 * Per-team transaction advisory lock so all membership changes (role change,
 * removal, leaving) run sequentially. This way the "at least one ADMIN"
 * invariant cannot be bypassed by two concurrent requests.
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
    return { ok: false, code: 'NOT_FOUND', message: 'Member not found.' };
  }
  return { ok: false, code: 'LAST_ADMIN', message };
}

const ADD_MESSAGES = {
  TEAM_NOT_FOUND: 'Team not found.',
  ALREADY_MEMBER: 'This email is already a team member.',
  EMAIL_TAKEN:
    'This email is already registered. Use an invitation to add an existing account to this team.',
  DIVISION_NOT_FOUND: 'The selected division does not exist in this team.',
} as const;

export type AddTeamMemberResult =
  | { readonly ok: true; readonly member: TeamMemberSummary }
  | {
      readonly ok: false;
      readonly code: 'EMAIL_TAKEN' | 'ALREADY_MEMBER' | 'TEAM_NOT_FOUND' | 'DIVISION_NOT_FOUND';
      readonly message: string;
    };

/**
 * Add a member directly (ADMIN only): create a new account with the name,
 * email, and password entered by the admin, then add them to the team in one
 * transaction. Existing registered emails do not have their password changed;
 * the admin is directed to the invitation flow so existing accounts are not
 * overwritten.
 */
export async function addTeamMemberDirectly(params: {
  readonly teamId: string;
  readonly name: string;
  readonly email: string;
  readonly password: string;
  readonly role: TeamRole;
  readonly divisionId?: string | null;
}): Promise<AddTeamMemberResult> {
  const email = normalizeEmail(params.email);
  const passwordHash = await hashPassword(params.password);

  try {
    return await prisma.$transaction(async (tx): Promise<AddTeamMemberResult> => {
      await lockTeam(tx, params.teamId);
      const team = await tx.team.findUnique({
        where: { id: params.teamId },
        select: { id: true },
      });
      if (!team) {
        return { ok: false, code: 'TEAM_NOT_FOUND', message: ADD_MESSAGES.TEAM_NOT_FOUND };
      }

      let division: { id: string; name: string } | null = null;
      if (params.divisionId) {
        division = await tx.division.findFirst({
          where: { id: params.divisionId, teamId: params.teamId },
          select: { id: true, name: true },
        });
        if (!division) {
          return { ok: false, code: 'DIVISION_NOT_FOUND', message: ADD_MESSAGES.DIVISION_NOT_FOUND };
        }
      }

      const existingUser = await tx.user.findUnique({
        where: { email },
        select: {
          id: true,
          memberships: {
            where: { teamId: params.teamId },
            select: { userId: true },
          },
        },
      });
      if (existingUser) {
        if (existingUser.memberships.length > 0) {
          return { ok: false, code: 'ALREADY_MEMBER', message: ADD_MESSAGES.ALREADY_MEMBER };
        }
        return { ok: false, code: 'EMAIL_TAKEN', message: ADD_MESSAGES.EMAIL_TAKEN };
      }

      const user = await tx.user.create({
        data: { name: params.name, email, passwordHash },
        select: { id: true, name: true, email: true },
      });
      await tx.teamMembership.create({
        data: {
          teamId: params.teamId,
          userId: user.id,
          role: params.role,
          divisionId: params.divisionId ?? null,
        },
      });
      return {
        ok: true,
        member: {
          userId: user.id,
          name: user.name,
          email: user.email,
          role: params.role,
          divisionId: division?.id ?? null,
          division,
        },
      };
    });
  } catch (error) {
    if (errorCodeOf(error) === 'P2002') {
      return { ok: false, code: 'EMAIL_TAKEN', message: ADD_MESSAGES.EMAIL_TAKEN };
    }
    throw error;
  }
}

/** Change a member's role (ADMIN ↔ MEMBER) with the last-ADMIN rule. */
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
        return policyFailure('NOT_A_MEMBER', 'Member not found.');
      }
    }
    return { ok: true as const };
  });

  if (!result.ok) return result;
  return { ok: true, members: await listTeamMembers(teamId) };
}

export type UpdateTeamMemberResult =
  | { readonly ok: true; readonly members: TeamMemberSummary[] }
  | {
      readonly ok: false;
      readonly code: 'NOT_FOUND' | 'LAST_ADMIN' | 'DIVISION_NOT_FOUND';
      readonly message: string;
    };

/**
 * Update a member's role and/or division atomically (ADMIN only). Role changes
 * preserve the last-ADMIN invariant; divisionId is validated against the team
 * so a member cannot be assigned another team's division.
 */
export async function updateTeamMember(
  teamId: string,
  targetUserId: string,
  input: { readonly role?: TeamRole; readonly divisionId?: string | null },
): Promise<UpdateTeamMemberResult> {
  const result = await prisma.$transaction(async (tx): Promise<UpdateTeamMemberResult> => {
    await lockTeam(tx, teamId);
    const members = await membersForUpdate(tx, teamId);

    if (input.role !== undefined) {
      const decision = decideChangeMemberRole(members, targetUserId, input.role);
      if (!decision.ok) return policyFailure(decision.code, decision.message);
    }

    if (input.divisionId !== undefined && input.divisionId !== null) {
      const division = await tx.division.findFirst({
        where: { id: input.divisionId, teamId },
        select: { id: true },
      });
      if (!division) {
        return {
          ok: false,
          code: 'DIVISION_NOT_FOUND',
          message: ADD_MESSAGES.DIVISION_NOT_FOUND,
        };
      }
    }

    const updated = await tx.teamMembership.updateMany({
      where: { teamId, userId: targetUserId },
      data: {
        ...(input.role !== undefined ? { role: input.role } : {}),
        ...(input.divisionId !== undefined ? { divisionId: input.divisionId } : {}),
      },
    });
    if (updated.count === 0) {
      return { ok: false, code: 'NOT_FOUND', message: 'Member not found.' };
    }
    return { ok: true, members: [] };
  });

  if (!result.ok) return result;
  return { ok: true, members: await listTeamMembers(teamId) };
}

/** Remove a member from the team (used by ADMIN; for yourself prefer leaving). */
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
      return policyFailure('NOT_A_MEMBER', 'Member not found.');
    }
    return { ok: true as const };
  });

  if (!result.ok) return result;
  return { ok: true, members: await listTeamMembers(teamId) };
}

/** Leave the team (all members; the last ADMIN is refused). */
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
      return policyFailure('NOT_A_MEMBER', 'Member not found.');
    }
    return { ok: true as const };
  });

  if (!result.ok) return result;
  return { ok: true, members: await listTeamMembers(teamId) };
}
