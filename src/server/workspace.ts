import 'server-only';
import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import type { TeamMembership, TeamRole } from '@/domain/authz';

export const TEAM_COOKIE_NAME = 'pm_team';
export const TEAM_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export interface MembershipSummary {
  readonly teamId: string;
  readonly teamName: string;
  readonly teamSlug: string;
  readonly role: TeamRole;
}

export interface WorkspaceContext {
  readonly memberships: readonly MembershipSummary[];
  readonly activeTeamId: string | null;
  readonly activeTeam: MembershipSummary | null;
}

/** Semua tim yang diikuti pengguna (urut keanggotaan terlama lebih dulu). */
export async function listMemberships(userId: string): Promise<MembershipSummary[]> {
  const rows = await prisma.teamMembership.findMany({
    where: { userId },
    select: {
      teamId: true,
      role: true,
      team: { select: { name: true, slug: true } },
    },
    orderBy: [{ createdAt: 'asc' }, { teamId: 'asc' }],
  });
  return rows.map((row) => ({
    teamId: row.teamId,
    teamName: row.team.name,
    teamSlug: row.team.slug,
    role: row.role,
  }));
}

/** Keanggotaan pengguna pada tim tertentu, atau null bila bukan anggota. */
export async function getMembership(userId: string, teamId: string): Promise<TeamMembership | null> {
  const row = await prisma.teamMembership.findUnique({
    where: { teamId_userId: { teamId, userId } },
    select: { teamId: true, userId: true, role: true },
  });
  return row;
}

/**
 * Konteks ruang kerja untuk halaman (Server Component). Cookie `pm_team`
 * memilih tim aktif. Tanpa cookie, dipakai keanggotaan pertama. Cookie yang
 * menunjuk tim di luar keanggotaan pengguna ditolak (activeTeam null), sama
 * seperti resolveActiveMembership untuk API; UI wajib meminta pengguna memilih
 * tim yang valid agar halaman dan API tidak berbeda pandangan.
 */
export async function getWorkspaceContext(userId: string): Promise<WorkspaceContext> {
  const [memberships, store] = await Promise.all([listMemberships(userId), cookies()]);
  const cookieTeamId = store.get(TEAM_COOKIE_NAME)?.value;
  const activeTeam = cookieTeamId
    ? (memberships.find((membership) => membership.teamId === cookieTeamId) ?? null)
    : (memberships[0] ?? null);
  return { memberships, activeTeamId: activeTeam?.teamId ?? null, activeTeam };
}

/**
 * Keanggotaan aktif untuk API. Cookie `pm_team` yang menunjuk tim di luar
 * keanggotaan pengguna ditolak (null), bukan fallback ke tim lain.
 * Tanpa cookie, dipakai keanggotaan pertama.
 */
export async function resolveActiveMembership(
  userId: string,
): Promise<{ membership: TeamMembership; summary: MembershipSummary } | null> {
  const memberships = await listMemberships(userId);
  if (memberships.length === 0) return null;
  const store = await cookies();
  const cookieTeamId = store.get(TEAM_COOKIE_NAME)?.value;
  const active = cookieTeamId
    ? memberships.find((membership) => membership.teamId === cookieTeamId)
    : memberships[0];
  if (!active) return null;
  return {
    membership: { teamId: active.teamId, userId, role: active.role },
    summary: active,
  };
}

export function setTeamCookie(response: NextResponse, teamId: string): void {
  response.cookies.set(TEAM_COOKIE_NAME, teamId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: TEAM_COOKIE_MAX_AGE,
  });
}

export function clearTeamCookie(response: NextResponse): void {
  response.cookies.set(TEAM_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}
