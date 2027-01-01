import 'server-only';
import type { NextResponse } from 'next/server';
import type { TeamRole } from '@/domain/authz';
import { getCurrentUser, type AuthUser } from './auth';
import { jsonError } from './http';
import { resolveActiveMembership } from './workspace';

export type ApiAuthResult =
  | { readonly ok: true; readonly user: AuthUser }
  | { readonly ok: false; readonly response: NextResponse };

/** Wajib sesi login untuk route API. Mengembalikan 401 generik bila tidak ada sesi. */
export async function requireApiUser(): Promise<ApiAuthResult> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      response: jsonError(401, 'UNAUTHENTICATED', 'Sesi tidak valid. Silakan masuk kembali.'),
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
 * Wajib sesi login DAN tim aktif yang valid. Sumber daya hanya boleh disentuh
 * bila berada di tim aktif (isolasi antar-tim); cookie `pm_team` asing → 404.
 */
export async function requireApiTeam(): Promise<ApiTeamResult> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth;
  const active = await resolveActiveMembership(auth.user.id);
  if (!active) {
    return {
      ok: false,
      response: jsonError(404, 'TEAM_NOT_FOUND', 'Tim tidak ditemukan.'),
    };
  }
  return {
    ok: true,
    user: auth.user,
    teamId: active.membership.teamId,
    role: active.membership.role,
  };
}
