import 'server-only';
import type { NextResponse } from 'next/server';
import type { TeamRole } from '@/domain/authz';
import { getCurrentUser, type AuthUser } from './auth';
import { jsonError } from './http';
import { resolveActiveMembership } from './workspace';

export type ApiAuthResult =
  | { readonly ok: true; readonly user: AuthUser }
  | { readonly ok: false; readonly response: NextResponse };

/** Requires a signed-in session for API routes. Returns a generic 401 when there is no session. */
export async function requireApiUser(): Promise<ApiAuthResult> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      response: jsonError(401, 'UNAUTHENTICATED', 'Session is invalid. Please sign in again.'),
    };
  }
  return { ok: true, user };
}

export type ApiTeamResult =
  | {
      readonly ok: true;
      readonly user: AuthUser;
      readonly teamId: string;
      readonly role: TeamRole;
    }
  | { readonly ok: false; readonly response: NextResponse };

/**
 * Requires a signed-in session AND a valid active team. Resources may only be
 * touched when they belong to the active team (cross-team isolation); a foreign
 * `pm_team` cookie → 404.
 */
export async function requireApiTeam(): Promise<ApiTeamResult> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth;
  const active = await resolveActiveMembership(auth.user.id);
  if (!active) {
    return {
      ok: false,
      response: jsonError(404, 'TEAM_NOT_FOUND', 'Team not found.'),
    };
  }
  return {
    ok: true,
    user: auth.user,
    teamId: active.membership.teamId,
    role: active.membership.role,
  };
}
