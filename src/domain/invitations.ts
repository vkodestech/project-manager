/**
 * Aturan undangan tim (murni, tanpa I/O).
 *
 * - Hanya ADMIN pada tim yang sama yang boleh mengundang (lihat assertCanInviteMember).
 * - Email selalu dinormalkan ke huruf kecil sebelum disimpan/dicocokkan.
 * - Token undangan disimpan sebagai hash SHA-256 (64 hex), bukan plaintext.
 * - Undangan berlaku INVITATION_TTL_DAYS hari sejak dibuat.
 * - Status: PENDING -> ACCEPTED (acceptedAt) atau REVOKED (revokedAt);
 *   PENDING yang lewat expiresAt dianggap EXPIRED.
 *
 * Database menjaga:
 * - CHECK (email = lower(email)) pada User dan TeamInvitation.
 * - Partial unique index (teamId, email) WHERE acceptedAt IS NULL AND revokedAt IS NULL
 *   sehingga hanya ada satu undangan aktif per email per tim. Undangan yang
 *   sudah EXPIRED tetap "aktif" menurut index sampai di-revoke (revokedAt diisi)
 *   oleh service sebelum membuat undangan pengganti.
 */

import type { TeamMembership } from './authz';
import { assertCanInviteMember } from './authz';
import { isTokenHashFormat } from './tokens';
import type { TeamRole } from './teams';

export const EMAIL_MAX_LENGTH = 320;
export const INVITATION_TTL_DAYS = 7;
export const INVITATION_TTL_MS = INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000;

// Validasi sengaja konservatif: satu @, ada domain bertitik, tanpa spasi.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Token undangan = 32 byte acak dalam base64url (43 karakter); terima 32–128 karakter. */
const INVITATION_TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;

export class InvalidEmailError extends Error {
  readonly code = 'INVALID_EMAIL' as const;

  constructor() {
    super('Format email tidak valid.');
    this.name = 'InvalidEmailError';
  }
}

export class InvalidInvitationError extends Error {
  readonly code = 'INVALID_INVITATION' as const;

  constructor(message: string) {
    super(message);
    this.name = 'InvalidInvitationError';
  }
}

/** Trim + lowercase, lalu validasi format. Melempar InvalidEmailError bila tidak valid. */
export function normalizeEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  if (
    normalized.length === 0 ||
    normalized.length > EMAIL_MAX_LENGTH ||
    !EMAIL_PATTERN.test(normalized)
  ) {
    throw new InvalidEmailError();
  }
  return normalized;
}

export function isValidEmail(email: string): boolean {
  try {
    normalizeEmail(email);
    return true;
  } catch {
    return false;
  }
}

export function createInvitationExpiry(now: Date): Date {
  return new Date(now.getTime() + INVITATION_TTL_MS);
}

export interface InvitationTimestamps {
  readonly expiresAt: Date;
  readonly acceptedAt: Date | null;
  readonly revokedAt: Date | null;
}

export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';

export function invitationStatus(invitation: InvitationTimestamps, now: Date): InvitationStatus {
  if (invitation.acceptedAt !== null) return 'ACCEPTED';
  if (invitation.revokedAt !== null) return 'REVOKED';
  if (invitation.expiresAt.getTime() <= now.getTime()) return 'EXPIRED';
  return 'PENDING';
}

/** Hanya undangan PENDING yang belum kedaluwarsa yang boleh diterima. */
export function isInvitationAcceptable(invitation: InvitationTimestamps, now: Date): boolean {
  return invitationStatus(invitation, now) === 'PENDING';
}

/**
 * Predikat yang sama dengan partial unique index database:
 * undangan dianggap "aktif" selama belum diterima dan belum di-revoke
 * (terlepas dari kedaluwarsa; service wajib merevoke yang kedaluwarsa dulu).
 */
export function isInvitationActive(invitation: Pick<InvitationTimestamps, 'acceptedAt' | 'revokedAt'>): boolean {
  return invitation.acceptedAt === null && invitation.revokedAt === null;
}

export interface InvitationDraft {
  readonly teamId: string;
  readonly email: string;
  readonly role: TeamRole;
  readonly tokenHash: string;
  readonly invitedById: string;
  readonly expiresAt: Date;
}

export interface PrepareInvitationInput {
  readonly teamId: string;
  readonly email: string;
  readonly role: TeamRole;
  readonly tokenHash: string;
  readonly invitedById: string;
  readonly now: Date;
}

/**
 * Bentuk record undangan yang siap disimpan. Menolak tokenHash yang bukan
 * SHA-256 hex (mis. token plaintext yang tidak sengaja dikirim).
 */
export function prepareInvitation(input: PrepareInvitationInput): InvitationDraft {
  if (!isTokenHashFormat(input.tokenHash)) {
    throw new InvalidInvitationError('Token undangan harus berupa hash SHA-256 hex, bukan token plaintext.');
  }
  return {
    teamId: input.teamId,
    email: normalizeEmail(input.email),
    role: input.role,
    tokenHash: input.tokenHash,
    invitedById: input.invitedById,
    expiresAt: createInvitationExpiry(input.now),
  };
}

/** Guard pengiriman undangan: hanya ADMIN tim yang sama. */
export function assertInviter(membership: TeamMembership | null | undefined, teamId: string): TeamMembership {
  return assertCanInviteMember(membership, teamId);
}

/** Token undangan dikirim lewat fragmen URL agar tidak tercatat di log akses/proxy. */
export function buildInvitationUrl(appUrl: string, token: string): string {
  const base = appUrl.replace(/\/+$/, '');
  return `${base}/undangan#token=${encodeURIComponent(token)}`;
}

export function isValidInvitationTokenFormat(value: string): boolean {
  return INVITATION_TOKEN_PATTERN.test(value);
}

export interface InvitationCreateInput {
  readonly email: string;
  readonly role: TeamRole;
}

export type InvitationCreateValidation =
  | { readonly ok: true; readonly value: InvitationCreateInput }
  | { readonly ok: false; readonly fields: Record<string, string> };

/** Validasi input undangan: email dinormalkan, peran hanya ADMIN atau MEMBER. */
export function validateInvitationCreate(body: Record<string, unknown>): InvitationCreateValidation {
  const fields: Record<string, string> = {};
  let email = '';
  if (typeof body.email !== 'string' || body.email.trim().length === 0) {
    fields.email = 'Email wajib diisi.';
  } else {
    try {
      email = normalizeEmail(body.email);
    } catch (error) {
      if (error instanceof InvalidEmailError) fields.email = 'Format email tidak valid.';
      else throw error;
    }
  }

  let role: TeamRole | null = null;
  if (body.role === 'ADMIN' || body.role === 'MEMBER') {
    role = body.role;
  } else {
    fields.role = 'Peran harus Admin atau Anggota.';
  }

  if (Object.keys(fields).length > 0 || role === null) {
    return { ok: false, fields };
  }
  return { ok: true, value: { email, role } };
}

/** Ambil token dari body; format salah diperlakukan sama dengan token tidak ditemukan. */
export function readInvitationToken(body: Record<string, unknown>): string | null {
  if (typeof body.token !== 'string') return null;
  const token = body.token.trim();
  return isValidInvitationTokenFormat(token) ? token : null;
}
