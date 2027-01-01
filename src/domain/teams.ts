/**
 * Aturan keanggotaan tim (murni, tanpa I/O).
 *
 * Invarian utama: sebuah tim wajib memiliki minimal satu ADMIN. Karena itu:
 * - ADMIN terakhir tidak boleh keluar dari tim.
 * - ADMIN terakhir tidak boleh dihapus (oleh dirinya sendiri maupun admin lain).
 * - ADMIN terakhir tidak boleh diturunkan menjadi MEMBER.
 * Untuk berpindah admin, promosikan anggota lain menjadi ADMIN terlebih dahulu
 * (changeMemberRole(..., 'ADMIN')), baru kemudian admin lama boleh keluar.
 *
 * Fungsi di sini hanya memutuskan kebijakan. Penulisan ke database harus
 * membungkus cek + update dalam satu transaksi agar dua admin yang keluar
 * bersamaan tidak lolos berdua (lihat catatan di README).
 */

export type TeamRole = 'ADMIN' | 'MEMBER';

export interface TeamMember {
  readonly userId: string;
  readonly role: TeamRole;
}

export type TeamPolicyErrorCode = 'NOT_A_MEMBER' | 'LAST_ADMIN';

export type TeamPolicyDecision =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly code: TeamPolicyErrorCode; readonly message: string };

export type TeamMutationResult =
  | { readonly ok: true; readonly members: TeamMember[] }
  | { readonly ok: false; readonly code: TeamPolicyErrorCode; readonly message: string };

export const TEAM_POLICY_MESSAGES = {
  NOT_A_MEMBER: 'Pengguna bukan anggota tim ini.',
  LAST_ADMIN_LEAVE:
    'Admin terakhir tidak dapat keluar dari tim. Promosikan anggota lain menjadi admin terlebih dahulu.',
  LAST_ADMIN_REMOVE:
    'Admin terakhir tidak dapat dihapus dari tim. Promosikan anggota lain menjadi admin terlebih dahulu.',
  LAST_ADMIN_DEMOTE:
    'Admin terakhir tidak dapat diturunkan perannya. Promosikan anggota lain menjadi admin terlebih dahulu.',
} as const;

function countAdmins(members: readonly TeamMember[]): number {
  let total = 0;
  for (const member of members) {
    if (member.role === 'ADMIN') total += 1;
  }
  return total;
}

function findMember(members: readonly TeamMember[], userId: string): TeamMember | undefined {
  return members.find((member) => member.userId === userId);
}

function isSoleAdmin(members: readonly TeamMember[], member: TeamMember): boolean {
  return member.role === 'ADMIN' && countAdmins(members) <= 1;
}

function deny(code: TeamPolicyErrorCode, message: string): { allowed: false; code: TeamPolicyErrorCode; message: string } {
  return { allowed: false, code, message };
}

/** Apakah `userId` boleh keluar dari tim dengan komposisi anggota saat ini? */
export function canLeaveTeam(members: readonly TeamMember[], userId: string): TeamPolicyDecision {
  const member = findMember(members, userId);
  if (!member) {
    return deny('NOT_A_MEMBER', TEAM_POLICY_MESSAGES.NOT_A_MEMBER);
  }
  if (isSoleAdmin(members, member)) {
    return deny('LAST_ADMIN', TEAM_POLICY_MESSAGES.LAST_ADMIN_LEAVE);
  }
  return { allowed: true };
}

/**
 * Terapkan keluarnya `userId` dari daftar anggota. Mengembalikan daftar anggota
 * baru bila diizinkan, atau alasan penolakan tanpa mengubah input.
 */
export function leaveTeam(members: readonly TeamMember[], userId: string): TeamMutationResult {
  const decision = canLeaveTeam(members, userId);
  if (!decision.allowed) {
    return { ok: false, code: decision.code, message: decision.message };
  }
  return { ok: true, members: members.filter((member) => member.userId !== userId) };
}

/**
 * Apakah `targetUserId` boleh dihapus dari tim? Berlaku juga untuk admin yang
 * menghapus dirinya sendiri (sama dengan keluar) dan admin yang menghapus admin
 * terakhir lainnya.
 */
export function canRemoveTeamMember(
  members: readonly TeamMember[],
  targetUserId: string,
): TeamPolicyDecision {
  const target = findMember(members, targetUserId);
  if (!target) {
    return deny('NOT_A_MEMBER', TEAM_POLICY_MESSAGES.NOT_A_MEMBER);
  }
  if (isSoleAdmin(members, target)) {
    return deny('LAST_ADMIN', TEAM_POLICY_MESSAGES.LAST_ADMIN_REMOVE);
  }
  return { allowed: true };
}

export function removeTeamMember(
  members: readonly TeamMember[],
  targetUserId: string,
): TeamMutationResult {
  const decision = canRemoveTeamMember(members, targetUserId);
  if (!decision.allowed) {
    return { ok: false, code: decision.code, message: decision.message };
  }
  return { ok: true, members: members.filter((member) => member.userId !== targetUserId) };
}

/* ---------- Validasi & slug tim (F3/onboarding) ---------- */

export const TEAM_NAME_MAX = 80;

export type TeamNameValidation =
  | { readonly ok: true; readonly name: string }
  | { readonly ok: false; readonly message: string };

export function validateTeamName(raw: unknown): TeamNameValidation {
  if (typeof raw !== 'string') return { ok: false, message: 'Nama tim wajib diisi.' };
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name.length === 0) return { ok: false, message: 'Nama tim wajib diisi.' };
  if (name.length > TEAM_NAME_MAX) {
    return { ok: false, message: `Nama tim maksimal ${TEAM_NAME_MAX} karakter.` };
  }
  return { ok: true, name };
}

/**
 * Dasar slug dari nama tim: huruf kecil, angka, tanda hubung. Bila nama tidak
 * menghasilkan karakter yang bisa dipakai (mis. hanya simbol), kembalikan
 * "tim". Service menambahkan akhiran acak agar unik.
 */
export function teamSlugBase(name: string): string {
  const slug = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
  return slug.length > 0 ? slug : 'tim';
}

/**
 * Ubah peran anggota (mis. promosikan MEMBER menjadi ADMIN untuk transfer
 * admin). Menolak menurunkan ADMIN terakhir menjadi MEMBER.
 */
export function changeMemberRole(
  members: readonly TeamMember[],
  targetUserId: string,
  newRole: TeamRole,
): TeamMutationResult {
  const target = findMember(members, targetUserId);
  if (!target) {
    return { ok: false, code: 'NOT_A_MEMBER', message: TEAM_POLICY_MESSAGES.NOT_A_MEMBER };
  }
  if (target.role === newRole) {
    return { ok: true, members: members.map((member) => ({ ...member })) };
  }
  if (target.role === 'ADMIN' && newRole === 'MEMBER' && isSoleAdmin(members, target)) {
    return { ok: false, code: 'LAST_ADMIN', message: TEAM_POLICY_MESSAGES.LAST_ADMIN_DEMOTE };
  }
  return {
    ok: true,
    members: members.map((member) =>
      member.userId === targetUserId ? { ...member, role: newRole } : { ...member },
    ),
  };
}
