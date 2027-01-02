/**
 * Team-based authorization (pure, no I/O).
 *
 * Data isolation invariant: every project/task resource is owned by exactly one
 * team (directly via `teamId` on Project, or via relation traversal for Task,
 * ChecklistItem, and Comment). Before a resource is used, the server must:
 *   1. Load the user's membership in that team from the database.
 *   2. Load the resource along with its actual `teamId` from the database (DO NOT
 *      use a teamId sent by the client as the source of truth).
 *   3. Call `assertTeamAccess(membership, resource)` — or
 *      `assertTeamRole` for admin-only actions.
 *
 * Prisma queries for project/task data must use `resolveTeamScope` in the
 * `where` clause (e.g. `where: { ...scope, id: projectId }`) so the teamId
 * filter is always present, not just protected by the UI.
 *
 * RELEASE GATE: the unit tests in this file only prove the policy. API isolation
 * tests (cross-team requests must return 403/404) and UI E2E tests (Playwright:
 * team A users cannot see or change team B data) must pass before release — a
 * release requirement in the PRD, scheduled with the page on days 2–3.
 */

import type { TeamRole } from './teams';

export type { TeamRole };

export interface TeamMembership {
  readonly teamId: string;
  readonly userId: string;
  readonly role: TeamRole;
}

/** Any resource that can be traced to a single team. */
export interface TeamScopedResource {
  readonly teamId: string;
}

export type TeamAction =
  | 'read'
  | 'manage_projects'
  | 'manage_tasks'
  | 'invite_members'
  | 'manage_members'
  | 'manage_divisions'
  | 'manage_team';

/** Actions that only an ADMIN of the same team may perform. */
export const ADMIN_ONLY_TEAM_ACTIONS: ReadonlySet<TeamAction> = new Set<TeamAction>([
  'invite_members',
  'manage_members',
  'manage_divisions',
  'manage_team',
]);

export class TeamAccessDeniedError extends Error {
  readonly code = 'TEAM_ACCESS_DENIED' as const;

  constructor(message = 'Access denied: resource is outside your team.') {
    super(message);
    this.name = 'TeamAccessDeniedError';
  }
}

export class TeamRoleRequiredError extends Error {
  readonly code = 'TEAM_ROLE_REQUIRED' as const;
  readonly action: TeamAction;

  constructor(action: TeamAction) {
    super('Access denied: this action requires the ADMIN role on that team.');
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
 * Main team-isolation guard. Returns the verified membership, or throws
 * TeamAccessDeniedError (without leaking whether the resource exists).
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

/** Ensure the resource actually belongs to the currently scoped team (e.g. after findUnique). */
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
    throw new TeamAccessDeniedError('Access denied: your role is not allowed to perform this action.');
  }
  return checked;
}

/** Only an ADMIN of the same team may invite members. */
export function assertCanInviteMember(
  membership: TeamMembership | null | undefined,
  teamId: string,
): TeamMembership {
  const checked = assertTeamAccess(membership, { teamId });
  if (checked.role !== 'ADMIN') {
    throw new TeamAccessDeniedError('Access denied: only team admins can invite members.');
  }
  return checked;
}

/**
 * `where` scope for repositories. `requestedTeamId` must come from the route
 * or an already verified resource; this function rejects when it differs from
 * the user's membership team.
 */
export function resolveTeamScope(
  membership: TeamMembership | null | undefined,
  requestedTeamId: string,
): { readonly teamId: string } {
  const checked = assertTeamAccess(membership, { teamId: requestedTeamId });
  return { teamId: checked.teamId };
}
