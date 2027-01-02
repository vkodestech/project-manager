import 'server-only';
import { prisma } from '@/lib/db';
import { lockTeam } from './team-members';

export interface WorkspaceOverview {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly memberCount: number;
  readonly projectCount: number;
  readonly taskCount: number;
}

export interface RenamedWorkspace {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly updatedAt: string;
}

/**
 * Summary shown on the workspace management page. Counts are scoped to the
 * team so callers never see data from another workspace.
 */
export async function getWorkspaceOverview(teamId: string): Promise<WorkspaceOverview | null> {
  const [team, memberCount, projectCount, taskCount] = await Promise.all([
    prisma.team.findUnique({
      where: { id: teamId },
      select: { id: true, name: true, slug: true, createdAt: true, updatedAt: true },
    }),
    prisma.teamMembership.count({ where: { teamId } }),
    prisma.project.count({ where: { teamId } }),
    prisma.task.count({ where: { project: { teamId } } }),
  ]);
  if (!team) return null;
  return {
    id: team.id,
    name: team.name,
    slug: team.slug,
    createdAt: team.createdAt.toISOString(),
    updatedAt: team.updatedAt.toISOString(),
    memberCount,
    projectCount,
    taskCount,
  };
}

/** Rename a workspace. Returns null when the team no longer exists. */
export async function renameWorkspace(
  teamId: string,
  name: string,
): Promise<RenamedWorkspace | null> {
  return prisma.$transaction(async (tx) => {
    await lockTeam(tx, teamId);
    const existing = await tx.team.findUnique({
      where: { id: teamId },
      select: { id: true },
    });
    if (!existing) return null;
    const updated = await tx.team.update({
      where: { id: teamId },
      data: { name },
      select: { id: true, name: true, slug: true, updatedAt: true },
    });
    return { ...updated, updatedAt: updated.updatedAt.toISOString() };
  });
}

/**
 * Permanently delete a workspace and everything that belongs to it. Relations
 * cascade at the database level (memberships, invitations, projects, tasks,
 * files, checklists, comments). Returns the deleted team id, or null when the
 * team no longer exists.
 */
export async function deleteWorkspace(teamId: string): Promise<{ readonly id: string } | null> {
  return prisma.$transaction(async (tx) => {
    await lockTeam(tx, teamId);
    const existing = await tx.team.findUnique({
      where: { id: teamId },
      select: { id: true },
    });
    if (!existing) return null;
    await tx.team.delete({ where: { id: teamId } });
    return { id: existing.id };
  });
}
