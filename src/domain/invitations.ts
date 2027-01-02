/**
 * Team invitation rules (pure, no I/O).
 *
 * - Only an ADMIN of the same team may invite (see assertCanInviteMember).
 * - Emails are always normalized to lowercase before being stored/matched.
 * - Invitation tokens are stored as SHA-256 hashes (64 hex), not plaintext.
 * - Invitations are valid for INVITATION_TTL_DAYS days from creation.
 * - Status: PENDING -> ACCEPTED (acceptedAt) or REVOKED (revokedAt);
 *   a PENDING invitation past expiresAt is treated as EXPIRED.
 *
 * The database enforces:
 * - CHECK (email = lower(email)) on User and TeamInvitation.
 * - Partial unique index (teamId, email) WHERE acceptedAt IS NULL AND revokedAt IS NULL
 *   so there is only one active invitation per email per team. Invitations that
 *   are already EXPIRED remain "active" according to the index until revoked
 *   (revokedAt set) by the service before creating a replacement invitation.
 */

import type { TeamMembership } from './authz';
import { assertCanInviteMember } from './authz';
import { readOptionalDivisionId } from './divisions';
import { isTokenHashFormat } from './tokens';
import type { TeamRole } from './teams';

export const EMAIL_MAX_LENGTH = 320;
export const INVITATION_TTL_DAYS = 7;
export const INVITATION_TTL_MS = INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000;

// Validation is intentionally conservative: one @, a dotted domain, no spaces.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Invitation token = 32 random bytes in base64url (43 characters); accept 32–128 characters. */
const INVITATION_TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;

export class InvalidEmailError extends Error {
  readonly code = 'INVALID_EMAIL' as const;

  constructor() {
    super('Invalid email format.');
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

/** Trim + lowercase, then validate format. Throws InvalidEmailError when invalid. */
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

/** Only PENDING invitations that have not expired may be accepted. */
export function isInvitationAcceptable(invitation: InvitationTimestamps, now: Date): boolean {
  return invitationStatus(invitation, now) === 'PENDING';
}

/**
 * Same predicate as the database partial unique index:
 * an invitation is considered "active" while it has not been accepted and not
 * been revoked (regardless of expiry; the service must revoke expired ones first).
 */
export function isInvitationActive(invitation: Pick<InvitationTimestamps, 'acceptedAt' | 'revokedAt'>): boolean {
  return invitation.acceptedAt === null && invitation.revokedAt === null;
}

export interface InvitationDraft {
  readonly teamId: string;
  readonly email: string;
  readonly role: TeamRole;
  readonly divisionId: string | null;
  readonly tokenHash: string;
  readonly invitedById: string;
  readonly expiresAt: Date;
}

export interface PrepareInvitationInput {
  readonly teamId: string;
  readonly email: string;
  readonly role: TeamRole;
  readonly divisionId?: string | null;
  readonly tokenHash: string;
  readonly invitedById: string;
  readonly now: Date;
}

/**
 * Builds the invitation record ready to store. Rejects a tokenHash that is not
 * SHA-256 hex (e.g. a plaintext token sent by mistake).
 */
export function prepareInvitation(input: PrepareInvitationInput): InvitationDraft {
  if (!isTokenHashFormat(input.tokenHash)) {
    throw new InvalidInvitationError('Invitation token must be a SHA-256 hex hash, not a plaintext token.');
  }
  return {
    teamId: input.teamId,
    email: normalizeEmail(input.email),
    role: input.role,
    divisionId: input.divisionId ?? null,
    tokenHash: input.tokenHash,
    invitedById: input.invitedById,
    expiresAt: createInvitationExpiry(input.now),
  };
}

/** Invitation sending guard: only an ADMIN of the same team. */
export function assertInviter(membership: TeamMembership | null | undefined, teamId: string): TeamMembership {
  return assertCanInviteMember(membership, teamId);
}

/** Invitation tokens are sent via the URL fragment so they are not recorded in access/proxy logs. */
export function buildInvitationUrl(appUrl: string, token: string): string {
  const base = appUrl.replace(/\/+$/, '');
  return `${base}/invitation#token=${encodeURIComponent(token)}`;
}

export function isValidInvitationTokenFormat(value: string): boolean {
  return INVITATION_TOKEN_PATTERN.test(value);
}

export interface InvitationCreateInput {
  readonly email: string;
  readonly role: TeamRole;
  readonly divisionId: string | null;
}

export type InvitationCreateValidation =
  | { readonly ok: true; readonly value: InvitationCreateInput }
  | { readonly ok: false; readonly fields: Record<string, string> };

/** Validate invitation input: email is normalized, role is only ADMIN or MEMBER. */
export function validateInvitationCreate(body: Record<string, unknown>): InvitationCreateValidation {
  const fields: Record<string, string> = {};
  let email = '';
  if (typeof body.email !== 'string' || body.email.trim().length === 0) {
    fields.email = 'Email is required.';
  } else {
    try {
      email = normalizeEmail(body.email);
    } catch (error) {
      if (error instanceof InvalidEmailError) fields.email = 'Invalid email format.';
      else throw error;
    }
  }

  let role: TeamRole | null = null;
  if (body.role === 'ADMIN' || body.role === 'MEMBER') {
    role = body.role;
  } else {
    fields.role = 'Role must be Admin or Member.';
  }

  const divisionId = readOptionalDivisionId(body, fields) ?? null;

  if (Object.keys(fields).length > 0 || role === null) {
    return { ok: false, fields };
  }
  return { ok: true, value: { email, role, divisionId } };
}

/** Read the token from the body; invalid format is treated the same as token not found. */
export function readInvitationToken(body: Record<string, unknown>): string | null {
  if (typeof body.token !== 'string') return null;
  const token = body.token.trim();
  return isValidInvitationTokenFormat(token) ? token : null;
}
