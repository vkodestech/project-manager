import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import type { TeamRole } from '@/domain/authz';
import type { AuthUser } from './auth';
import {
  buildInvitationUrl,
  invitationStatus,
  normalizeEmail,
  prepareInvitation,
  type InvitationStatus,
} from '@/domain/invitations';
import { generateToken, hashToken } from '@/domain/tokens';
import { errorNameOf, logEvent } from './logger';
import { getMailer, sendTeamInvitationEmail } from './mailer';
import { lockTeam } from './team-members';

const INVITATION_SELECT = {
  id: true,
  email: true,
  role: true,
  expiresAt: true,
  acceptedAt: true,
  revokedAt: true,
  createdAt: true,
} as const;

type InvitationRow = Prisma.TeamInvitationGetPayload<{ select: typeof INVITATION_SELECT }>;

export interface InvitationSummary {
  readonly id: string;
  readonly email: string;
  readonly role: TeamRole;
  readonly status: InvitationStatus;
  readonly expiresAt: string;
  readonly createdAt: string;
}

export interface InvitationPreview {
  readonly teamName: string;
  readonly role: TeamRole;
  readonly status: InvitationStatus;
  readonly expiresAt: string;
  readonly emailMatch: boolean;
}

function mapInvitation(row: InvitationRow, now: Date): InvitationSummary {
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    status: invitationStatus(row, now),
    expiresAt: row.expiresAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
  };
}

/** Undangan aktif (PENDING/EXPIRED) pada tim; yang sudah diterima/dibatalkan tidak ditampilkan. */
export async function listTeamInvitations(
  teamId: string,
  now: Date = new Date(),
): Promise<InvitationSummary[]> {
  const rows = await prisma.teamInvitation.findMany({
    where: { teamId, acceptedAt: null, revokedAt: null },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 200,
    select: INVITATION_SELECT,
  });
  return rows.map((row) => mapInvitation(row, now));
}

const MESSAGES = {
  ALREADY_MEMBER: 'Email ini sudah menjadi anggota tim.',
  INVITATION_EXISTS:
    'Undangan aktif untuk email ini sudah ada. Gunakan Kirim ulang atau Batalkan.',
  TEAM_NOT_FOUND: 'Tim tidak ditemukan.',
  INVITATION_NOT_FOUND: 'Undangan tidak ditemukan atau tautan tidak valid.',
  INVITATION_ACCEPTED: 'Undangan ini sudah diterima dan tidak dapat diubah lagi.',
  INVITATION_REVOKED: 'Undangan ini sudah dibatalkan.',
  INVITATION_EXPIRED: 'Undangan sudah kedaluwarsa. Minta admin tim mengirim ulang undangan.',
  INVITATION_USED: 'Undangan ini sudah digunakan.',
  EMAIL_MISMATCH:
    'Undangan ini ditujukan untuk alamat email lain. Masuk dengan akun yang diundang.',
} as const;

function invitationUrl(token: string): string {
  return buildInvitationUrl(process.env.APP_URL || 'http://localhost:3000', token);
}

async function sendInvitationLink(
  params: {
    readonly requestId?: string;
    readonly invitationId: string;
    readonly to: string;
    readonly teamName: string;
    readonly inviterName: string;
    readonly role: TeamRole;
    readonly token: string;
    readonly expiresAt: Date;
  },
): Promise<boolean> {
  try {
    await sendTeamInvitationEmail(getMailer(), {
      to: params.to,
      teamName: params.teamName,
      inviterName: params.inviterName,
      role: params.role,
      inviteUrl: invitationUrl(params.token),
      expiresAt: params.expiresAt,
    });
    logEvent('info', 'team.invitation.email_sent', {
      requestId: params.requestId,
      invitationId: params.invitationId,
    });
    return true;
  } catch (error) {
    // Jangan catat email, token, atau URL undangan.
    logEvent('error', 'team.invitation.email_failed', {
      requestId: params.requestId,
      invitationId: params.invitationId,
      errorName: errorNameOf(error),
    });
    return false;
  }
}

export type InviteTeamMemberResult =
  | {
      readonly ok: true;
      readonly invitation: InvitationSummary;
      readonly emailSent: boolean;
    }
  | {
      readonly ok: false;
      readonly code: 'ALREADY_MEMBER' | 'INVITATION_EXISTS' | 'TEAM_NOT_FOUND';
      readonly message: string;
    };

/**
 * Buat undangan baru + kirim email berisi token plaintext.
 * Undangan PENDING yang sudah kedaluwarsa di-revoke lebih dulu agar partial
 * unique index (satu undangan aktif per tim+email) tetap terpenuhi.
 */
export async function inviteTeamMember(params: {
  readonly teamId: string;
  readonly email: string;
  readonly role: TeamRole;
  readonly invitedById: string;
  readonly inviterName: string;
  readonly requestId?: string;
}): Promise<InviteTeamMemberResult> {
  const now = new Date();
  const email = normalizeEmail(params.email);
  const token = generateToken();
  const tokenHash = hashToken(token);

  type TxResult =
    | {
        readonly ok: true;
        readonly invitation: InvitationSummary;
        readonly teamName: string;
      }
    | {
        readonly ok: false;
        readonly code: 'ALREADY_MEMBER' | 'INVITATION_EXISTS' | 'TEAM_NOT_FOUND';
        readonly message: string;
      };

  let result: TxResult;
  try {
    result = await prisma.$transaction(async (tx): Promise<TxResult> => {
      await lockTeam(tx, params.teamId);
      const team = await tx.team.findUnique({
        where: { id: params.teamId },
        select: { name: true },
      });
      if (!team) {
        return { ok: false, code: 'TEAM_NOT_FOUND', message: MESSAGES.TEAM_NOT_FOUND };
      }

      const existingMember = await tx.teamMembership.findFirst({
        where: { teamId: params.teamId, user: { email } },
        select: { userId: true },
      });
      if (existingMember) {
        return { ok: false, code: 'ALREADY_MEMBER', message: MESSAGES.ALREADY_MEMBER };
      }

      const active = await tx.teamInvitation.findMany({
        where: {
          teamId: params.teamId,
          email,
          acceptedAt: null,
          revokedAt: null,
        },
        select: { id: true, expiresAt: true },
      });
      if (active.some((invitation) => invitation.expiresAt.getTime() > now.getTime())) {
        return { ok: false, code: 'INVITATION_EXISTS', message: MESSAGES.INVITATION_EXISTS };
      }
      if (active.length > 0) {
        await tx.teamInvitation.updateMany({
          where: {
            id: { in: active.map((invitation) => invitation.id) },
            acceptedAt: null,
            revokedAt: null,
          },
          data: { revokedAt: now },
        });
      }

      const draft = prepareInvitation({
        teamId: params.teamId,
        email,
        role: params.role,
        tokenHash,
        invitedById: params.invitedById,
        now,
      });
      const created = await tx.teamInvitation.create({
        data: draft,
        select: INVITATION_SELECT,
      });
      return { ok: true, invitation: mapInvitation(created, now), teamName: team.name };
    });
  } catch (error) {
    if (isInvitationUniqueConflict(error)) {
      return { ok: false, code: 'INVITATION_EXISTS', message: MESSAGES.INVITATION_EXISTS };
    }
    throw error;
  }

  if (!result.ok) return result;

  const emailSent = await sendInvitationLink({
    requestId: params.requestId,
    invitationId: result.invitation.id,
    to: result.invitation.email,
    teamName: result.teamName,
    inviterName: params.inviterName,
    role: result.invitation.role,
    token,
    expiresAt: new Date(result.invitation.expiresAt),
  });

  return { ok: true, invitation: result.invitation, emailSent };
}

export type RevokeInvitationResult =
  | { readonly ok: true; readonly id: string }
  | {
      readonly ok: false;
      readonly code: 'NOT_FOUND' | 'ACCEPTED';
      readonly message: string;
    };

/** Batalkan undangan aktif (PENDING/EXPIRED) pada tim; idempoten untuk yang sudah dibatalkan. */
export async function revokeTeamInvitation(
  teamId: string,
  invitationId: string,
): Promise<RevokeInvitationResult> {
  const now = new Date();
  return prisma.$transaction(async (tx): Promise<RevokeInvitationResult> => {
    await lockTeam(tx, teamId);
    const invitation = await tx.teamInvitation.findFirst({
      where: { id: invitationId, teamId },
      select: { id: true, acceptedAt: true, revokedAt: true },
    });
    if (!invitation) {
      return { ok: false, code: 'NOT_FOUND', message: MESSAGES.INVITATION_NOT_FOUND };
    }
    if (invitation.acceptedAt !== null) {
      return { ok: false, code: 'ACCEPTED', message: MESSAGES.INVITATION_ACCEPTED };
    }
    if (invitation.revokedAt !== null) {
      return { ok: true, id: invitation.id };
    }
    await tx.teamInvitation.update({
      where: { id: invitation.id },
      data: { revokedAt: now },
    });
    return { ok: true, id: invitation.id };
  });
}

export type ResendInvitationResult = InviteTeamMemberResult | {
  readonly ok: false;
  readonly code: 'NOT_FOUND' | 'ACCEPTED' | 'REVOKED';
  readonly message: string;
};

/**
 * Kirim ulang undangan: undangan lama di-revoke lalu undangan baru dengan
 * token dan masa berlaku baru dibuat. Token lama otomatis tidak berlaku.
 */
export async function resendTeamInvitation(params: {
  readonly teamId: string;
  readonly invitationId: string;
  readonly invitedById: string;
  readonly inviterName: string;
  readonly requestId?: string;
}): Promise<ResendInvitationResult> {
  const now = new Date();
  const token = generateToken();
  const tokenHash = hashToken(token);

  type TxResult =
    | {
        readonly ok: true;
        readonly invitation: InvitationSummary;
        readonly teamName: string;
      }
    | {
        readonly ok: false;
        readonly code:
          | 'NOT_FOUND'
          | 'ACCEPTED'
          | 'REVOKED'
          | 'ALREADY_MEMBER';
        readonly message: string;
      };

  let result: TxResult;
  try {
    result = await prisma.$transaction(async (tx): Promise<TxResult> => {
      await lockTeam(tx, params.teamId);
      const old = await tx.teamInvitation.findFirst({
        where: { id: params.invitationId, teamId: params.teamId },
        select: { id: true, email: true, role: true, acceptedAt: true, revokedAt: true },
      });
      if (!old) {
        return { ok: false, code: 'NOT_FOUND', message: MESSAGES.INVITATION_NOT_FOUND };
      }
      if (old.acceptedAt !== null) {
        return { ok: false, code: 'ACCEPTED', message: MESSAGES.INVITATION_ACCEPTED };
      }
      if (old.revokedAt !== null) {
        return { ok: false, code: 'REVOKED', message: MESSAGES.INVITATION_REVOKED };
      }

      const team = await tx.team.findUnique({
        where: { id: params.teamId },
        select: { name: true },
      });
      if (!team) {
        return { ok: false, code: 'NOT_FOUND', message: MESSAGES.TEAM_NOT_FOUND };
      }

      const existingMember = await tx.teamMembership.findFirst({
        where: { teamId: params.teamId, user: { email: old.email } },
        select: { userId: true },
      });
      if (existingMember) {
        return { ok: false, code: 'ALREADY_MEMBER', message: MESSAGES.ALREADY_MEMBER };
      }

      await tx.teamInvitation.update({
        where: { id: old.id },
        data: { revokedAt: now },
      });
      const draft = prepareInvitation({
        teamId: params.teamId,
        email: old.email,
        role: old.role,
        tokenHash,
        invitedById: params.invitedById,
        now,
      });
      const created = await tx.teamInvitation.create({
        data: draft,
        select: INVITATION_SELECT,
      });
      return { ok: true, invitation: mapInvitation(created, now), teamName: team.name };
    });
  } catch (error) {
    if (isInvitationUniqueConflict(error)) {
      return { ok: false, code: 'INVITATION_EXISTS', message: MESSAGES.INVITATION_EXISTS };
    }
    throw error;
  }

  if (!result.ok) return result;

  const emailSent = await sendInvitationLink({
    requestId: params.requestId,
    invitationId: result.invitation.id,
    to: result.invitation.email,
    teamName: result.teamName,
    inviterName: params.inviterName,
    role: result.invitation.role,
    token,
    expiresAt: new Date(result.invitation.expiresAt),
  });

  return { ok: true, invitation: result.invitation, emailSent };
}

function isInvitationUniqueConflict(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const code = (error as { code?: unknown }).code;
  if (code === 'P2002') return true;
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes('TeamInvitation_active_team_email_key') ||
    message.includes('23505') ||
    message.toLowerCase().includes('duplicate key')
  );
}

/** Pratinjau undangan untuk pengguna yang sudah masuk (token di body, bukan URL). */
export async function getInvitationPreview(
  user: AuthUser,
  token: string,
): Promise<
  | { readonly ok: true; readonly invitation: InvitationPreview }
  | { readonly ok: false; readonly message: string }
> {
  const tokenHash = hashToken(token);
  const invitation = await prisma.teamInvitation.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      email: true,
      role: true,
      expiresAt: true,
      acceptedAt: true,
      revokedAt: true,
      team: { select: { name: true } },
    },
  });
  if (!invitation) {
    return { ok: false, message: MESSAGES.INVITATION_NOT_FOUND };
  }
  const now = new Date();
  return {
    ok: true,
    invitation: {
      teamName: invitation.team.name,
      role: invitation.role,
      status: invitationStatus(invitation, now),
      expiresAt: invitation.expiresAt.toISOString(),
      emailMatch: invitation.email === user.email.trim().toLowerCase(),
    },
  };
}

export type AcceptInvitationResult =
  | {
      readonly ok: true;
      readonly teamId: string;
      readonly teamName: string;
      readonly role: TeamRole;
      readonly alreadyMember: boolean;
    }
  | {
      readonly ok: false;
      readonly code:
        | 'NOT_FOUND'
        | 'ACCEPTED'
        | 'REVOKED'
        | 'EXPIRED'
        | 'EMAIL_MISMATCH';
      readonly message: string;
    };

/** Terima undangan: email harus sama, single-use, dan menambahkan keanggotaan. */
export async function acceptTeamInvitation(
  user: AuthUser,
  token: string,
): Promise<AcceptInvitationResult> {
  const tokenHash = hashToken(token);
  const now = new Date();
  const userEmail = user.email.trim().toLowerCase();

  return prisma.$transaction(async (tx): Promise<AcceptInvitationResult> => {
    const initial = await tx.teamInvitation.findUnique({
      where: { tokenHash },
      select: { id: true, teamId: true },
    });
    if (!initial) {
      return { ok: false, code: 'NOT_FOUND', message: MESSAGES.INVITATION_NOT_FOUND };
    }

    await lockTeam(tx, initial.teamId);
    const invitation = await tx.teamInvitation.findUnique({
      where: { id: initial.id },
      select: {
        id: true,
        teamId: true,
        email: true,
        role: true,
        expiresAt: true,
        acceptedAt: true,
        revokedAt: true,
        team: { select: { name: true } },
      },
    });
    if (!invitation) {
      return { ok: false, code: 'NOT_FOUND', message: MESSAGES.INVITATION_NOT_FOUND };
    }

    const status = invitationStatus(invitation, now);
    if (status === 'ACCEPTED') {
      return { ok: false, code: 'ACCEPTED', message: MESSAGES.INVITATION_USED };
    }
    if (status === 'REVOKED') {
      return { ok: false, code: 'REVOKED', message: MESSAGES.INVITATION_REVOKED };
    }
    if (status === 'EXPIRED') {
      return { ok: false, code: 'EXPIRED', message: MESSAGES.INVITATION_EXPIRED };
    }
    if (invitation.email !== userEmail) {
      return { ok: false, code: 'EMAIL_MISMATCH', message: MESSAGES.EMAIL_MISMATCH };
    }

    const existing = await tx.teamMembership.findUnique({
      where: { teamId_userId: { teamId: invitation.teamId, userId: user.id } },
      select: { role: true },
    });
    if (!existing) {
      await tx.teamMembership.create({
        data: { teamId: invitation.teamId, userId: user.id, role: invitation.role },
      });
    }

    const updated = await tx.teamInvitation.updateMany({
      where: { id: invitation.id, acceptedAt: null, revokedAt: null },
      data: { acceptedAt: now },
    });
    if (updated.count !== 1) {
      throw new Error('Undangan berubah bersamaan; transaksi dibatalkan.');
    }

    return {
      ok: true,
      teamId: invitation.teamId,
      teamName: invitation.team.name,
      role: existing?.role ?? invitation.role,
      alreadyMember: existing !== null,
    };
  });
}
