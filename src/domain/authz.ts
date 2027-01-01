/**
 * Otorisasi berbasis tim (murni, tanpa I/O).
 *
 * Invarian isolasi data: setiap resource proyek/tugas dimiliki tepat satu tim
 * (langsung lewat `teamId` pada Project, atau turunan lewat relasi untuk Task,
 * ChecklistItem, dan Comment). Sebelum resource dipakai, server wajib:
 *   1. Memuat keanggotaan pengguna pada tim tersebut dari database.
 *   2. Memuat resource beserta `teamId` aslinya dari database (JANGAN memakai
 *      teamId yang dikirim klien sebagai sumber kebenaran).
 *   3. Memanggil `assertTeamAccess(membership, resource)` — atau
 *      `assertTeamRole` untuk aksi khusus admin.
 *
 * Query Prisma untuk data proyek/tugas wajib memakai `resolveTeamScope` pada
 * klausa `where` (mis. `where: { ...scope, id: projectId }`) sehingga filter
 * teamId selalu ada, bukan hanya dilindungi UI.
 *
 * RELEASE GATE: tes unit di file ini hanya membuktikan kebijakan. Tes isolasi
 * API (request lintas tim harus 403/404) dan E2E UI (Playwright: pengguna tim A
 * tidak melihat/mengubah data tim B) wajib lulus sebelum rilis — syarat rilis
 * di PRD, dijadwalkan bersama halaman hari 2–3.
 */

import type { TeamRole } from './teams';

export type { TeamRole };

export interface TeamMembership {
  readonly teamId: string;
  readonly userId: string;
  readonly role: TeamRole;
}

/** Resource apa pun yang dapat dilacak ke satu tim. */
export interface TeamScopedResource {
  readonly teamId: string;
}

export type TeamAction =
  | 'read'
  | 'manage_projects'
  | 'manage_tasks'
  | 'invite_members'
  | 'manage_members'
  | 'manage_team';

/** Aksi yang hanya boleh dilakukan ADMIN pada tim yang sama. */
export const ADMIN_ONLY_TEAM_ACTIONS: ReadonlySet<TeamAction> = new Set<TeamAction>([
  'invite_members',
  'manage_members',
  'manage_team',
]);

export class TeamAccessDeniedError extends Error {
  readonly code = 'TEAM_ACCESS_DENIED' as const;

  constructor(message = 'Akses ditolak: resource berada di luar tim Anda.') {
    super(message);
    this.name = 'TeamAccessDeniedError';
  }
}

export class TeamRoleRequiredError extends Error {
  readonly code = 'TEAM_ROLE_REQUIRED' as const;
  readonly action: TeamAction;

  constructor(action: TeamAction) {
    super('Akses ditolak: aksi ini membutuhkan peran ADMIN pada tim tersebut.');
    this.name = 'TeamRoleRequiredError';
    this.action = action;
  }
}

export function canAccessTeamResource(
  membership: TeamMembership | null | undefined,
  resource: TeamScopedResource,
): boolean {
  return membership != null && membership.teamId === resource.teamId;
}

/**
 * Guard utama isolasi tim. Mengembalikan membership yang sudah terverifikasi,
 * atau melempar TeamAccessDeniedError (tanpa membocorkan apakah resource ada).
 */
export function assertTeamAccess(
  membership: TeamMembership | null | undefined,
  resource: TeamScopedResource,
): TeamMembership {
  if (membership == null || membership.teamId !== resource.teamId) {
    throw new TeamAccessDeniedError();
  }
  return membership;
}

/** Pastikan resource memang milik tim yang sedang di-scope (mis. setelah findUnique). */
export function assertResourceInTeam(resource: TeamScopedResource, teamId: string): void {
  if (resource.teamId !== teamId) {
    throw new TeamAccessDeniedError();
  }
}

export function hasTeamRole(
  membership: TeamMembership | null | undefined,
  resource: TeamScopedResource,
  allowedRoles: readonly TeamRole[],
): boolean {
  return (
    membership != null &&
    membership.teamId === resource.teamId &&
    allowedRoles.includes(membership.role)
  );
}

export function assertTeamRole(
  membership: TeamMembership | null | undefined,
  resource: TeamScopedResource,
  allowedRoles: readonly TeamRole[],
): TeamMembership {
  const checked = assertTeamAccess(membership, resource);
  if (!allowedRoles.includes(checked.role)) {
    throw new TeamAccessDeniedError('Akses ditolak: peran Anda tidak diizinkan untuk aksi ini.');
  }
  return checked;
}

/** Hanya ADMIN tim yang sama yang boleh mengundang anggota. */
export function assertCanInviteMember(
  membership: TeamMembership | null | undefined,
  teamId: string,
): TeamMembership {
  const checked = assertTeamAccess(membership, { teamId });
  if (checked.role !== 'ADMIN') {
    throw new TeamAccessDeniedError('Akses ditolak: hanya admin tim yang dapat mengundang anggota.');
  }
  return checked;
}

/**
 * Scope `where` untuk repository. `requestedTeamId` harus berasal dari route
 * atau resource yang sudah diverifikasi; fungsi ini menolak bila berbeda dari
 * tim keanggotaan pengguna.
 */
export function resolveTeamScope(
  membership: TeamMembership | null | undefined,
  requestedTeamId: string,
): { readonly teamId: string } {
  const checked = assertTeamAccess(membership, { teamId: requestedTeamId });
  return { teamId: checked.teamId };
}
