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

/** All teams the user belongs to (oldest membership first). */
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

/** The user's membership in a specific team, or null when not a member. */
export async function getMembership(userId: string, teamId: string): Promise<TeamMembership | null> {
  const row = await prisma.teamMembership.findUnique({
    where: { teamId_userId: { teamId, userId } },
    select: { teamId: true, userId: true, role: true },
  });
  return row;
}

/**
 * Working workspace context for a page (Server Component). The `pm_team` cookie
 * selects the active team. Without the cookie, the first membership is used. A
 * cookie pointing to a team outside the user's memberships is rejected
 * (activeTeam null), the same as resolveActiveMembership for the API; the UI
 * must ask the user to pick a valid team so the page and API do not disagree.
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
 * Active membership for the API. A `pm_team` cookie pointing to a team outside
 * the user's memberships is rejected (null), not falling back to another team.
 * Without the cookie, the first membership is used.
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
