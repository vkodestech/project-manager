/**
 * Team membership rules (pure, no I/O).
 *
 * Main invariant: a team must have at least one ADMIN. Therefore:
 * - The last ADMIN may not leave the team.
 * - The last ADMIN may not be removed (by themselves or by another admin).
 * - The last ADMIN may not be demoted to MEMBER.
 * To transfer admin, promote another member to ADMIN first
 * (changeMemberRole(..., 'ADMIN')), then the old admin may leave.
 *
 * The functions here only decide policy. Writes to the database must wrap the
 * check + update in a single transaction so two admins leaving at the same time
 * cannot both succeed (see the note in the README).
 */

import {
  AuthValidationError,
  validateEmail,
  validateName,
  validatePassword,
} from './auth';
import { readOptionalDivisionId } from './divisions';
import type { ValidationResult } from './projects';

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
  NOT_A_MEMBER: 'User is not a member of this team.',
  LAST_ADMIN_LEAVE:
    'The last admin cannot leave the team. Promote another member to admin first.',
  LAST_ADMIN_REMOVE:
    'The last admin cannot be removed from the team. Promote another member to admin first.',
  LAST_ADMIN_DEMOTE:
    'The last admin cannot be demoted. Promote another member to admin first.',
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

/** May `userId` leave the team with the current member composition? */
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
 * Apply `userId` leaving the member list. Returns the new member list when
 * allowed, or the denial reason without modifying the input.
 */
export function leaveTeam(members: readonly TeamMember[], userId: string): TeamMutationResult {
  const decision = canLeaveTeam(members, userId);
  if (!decision.allowed) {
    return { ok: false, code: decision.code, message: decision.message };
  }
  return { ok: true, members: members.filter((member) => member.userId !== userId) };
}

/**
 * May `targetUserId` be removed from the team? This also applies to an admin
 * removing themselves (same as leaving) and an admin removing the last other
 * admin.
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

/* ---------- Team validation & slug (F3/onboarding) ---------- */

export const TEAM_NAME_MAX = 80;

export type TeamNameValidation =
  | { readonly ok: true; readonly name: string }
  | { readonly ok: false; readonly message: string };

export function validateTeamName(raw: unknown): TeamNameValidation {
  if (typeof raw !== 'string') return { ok: false, message: 'Team name is required.' };
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name.length === 0) return { ok: false, message: 'Team name is required.' };
  if (name.length > TEAM_NAME_MAX) {
    return { ok: false, message: `Team name must be at most ${TEAM_NAME_MAX} characters.` };
  }
  return { ok: true, name };
}

/**
 * Base slug from the team name: lowercase letters, digits, hyphens. When the
 * name produces no usable characters (e.g. only symbols), return "team". The
 * service appends a random suffix to keep it unique.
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
  return slug.length > 0 ? slug : 'team';
}

/**
 * Change a member's role (e.g. promote MEMBER to ADMIN to transfer admin).
 * Refuses to demote the last ADMIN to MEMBER.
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

/* ---------- Add member manually (name, email, password) ---------- */

export interface TeamMemberCreateInput {
  readonly name: string;
  readonly email: string;
  readonly password: string;
  readonly role: TeamRole;
  readonly divisionId: string | null;
}

export type TeamMemberCreateValidation =
  | { readonly ok: true; readonly value: TeamMemberCreateInput }
  | { readonly ok: false; readonly fields: Record<string, string> };

/**
 * Validate the manual "Add member" form: name (username), email, password,
 * and role. Name/email/password rules are the same as account registration.
 */
export function validateTeamMemberCreate(
  body: Record<string, unknown>,
): TeamMemberCreateValidation {
  const fields: Record<string, string> = {};
  let name = '';
  let email = '';
  let password = '';

  try {
    name = validateName(body.name);
  } catch (error) {
    if (error instanceof AuthValidationError) fields.name = error.message;
    else throw error;
  }
  try {
    email = validateEmail(body.email);
  } catch (error) {
    if (error instanceof AuthValidationError) fields.email = error.message;
    else throw error;
  }
  try {
    password = validatePassword(body.password);
  } catch (error) {
    if (error instanceof AuthValidationError) fields.password = error.message;
    else throw error;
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
  return { ok: true, value: { name, email, password, role, divisionId } };
}

export interface TeamMemberUpdateInput {
  readonly role?: TeamRole;
  readonly divisionId?: string | null;
}

/** Validate PATCH /members/[id]: role and/or divisionId, at least one field. */
export function validateTeamMemberUpdate(
  body: Record<string, unknown>,
): ValidationResult<TeamMemberUpdateInput> {
  const fields: Record<string, string> = {};
  const value: { role?: TeamRole; divisionId?: string | null } = {};

  if (Object.prototype.hasOwnProperty.call(body, 'role')) {
    if (body.role === 'ADMIN' || body.role === 'MEMBER') value.role = body.role;
    else fields.role = 'Role must be Admin or Member.';
  }
  if (Object.prototype.hasOwnProperty.call(body, 'divisionId')) {
    const divisionId = readOptionalDivisionId(body, fields);
    if (!fields.divisionId) value.divisionId = divisionId ?? null;
  }

  if (Object.keys(fields).length === 0 && value.role === undefined && value.divisionId === undefined) {
    fields._form = 'No changes were sent.';
  }
  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value };
}
