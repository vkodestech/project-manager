import 'server-only';
import { prisma } from '@/lib/db';
import type { TeamMembership } from '@/domain/authz';
import {
  projectProgress,
  type ProjectInput,
  type ProjectProgress,
  type ProjectStatus,
} from '@/domain/projects';
import { divisionExistsInTeam } from './divisions';
import { getMembership } from './workspace';

export interface ProjectDivisionRef {
  readonly id: string;
  readonly name: string;
}

export interface ProjectRecord {
  readonly id: string;
  readonly teamId: string;
  readonly divisionId: string | null;
  readonly division: ProjectDivisionRef | null;
  readonly name: string;
  readonly description: string | null;
  readonly status: ProjectStatus;
  readonly archivedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface ProjectListItem {
  readonly id: string;
  readonly name: string;
  readonly division: ProjectDivisionRef | null;
  readonly description: string | null;
  readonly status: ProjectStatus;
  readonly archivedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly taskTotal: number;
  readonly taskDone: number;
  readonly progress: ProjectProgress;
}

export interface ProjectDetail extends ProjectListItem {
  readonly teamId: string;
}

const PROJECT_SELECT = {
  id: true,
  teamId: true,
  divisionId: true,
  division: { select: { id: true, name: true } },
  name: true,
  description: true,
  status: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

function toDetail(
  project: ProjectRecord,
  taskTotal: number,
  taskDone: number,
): ProjectDetail {
  return {
    id: project.id,
    teamId: project.teamId,
    name: project.name,
    division: project.division,
    description: project.description,
    status: project.status,
    archivedAt: project.archivedAt ? project.archivedAt.toISOString() : null,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
    taskTotal,
    taskDone,
    progress: projectProgress(taskDone, taskTotal),
  };
}

/** List one team's projects (active or archived) with task counts & progress. */
export async function listProjects(
  teamId: string,
  options: {
    readonly archived: boolean;
    readonly status?: ProjectStatus;
    readonly divisionId?: string;
  },
): Promise<ProjectListItem[]> {
  const projects = await prisma.project.findMany({
    where: {
      teamId,
      archivedAt: options.archived ? { not: null } : null,
      ...(options.status ? { status: options.status } : {}),
      ...(options.divisionId ? { divisionId: options.divisionId } : {}),
    },
    orderBy: options.archived
      ? [{ archivedAt: 'desc' }, { id: 'asc' }]
      : [{ createdAt: 'desc' }, { id: 'asc' }],
    select: {
      id: true,
      name: true,
      division: { select: { id: true, name: true } },
      description: true,
      status: true,
      archivedAt: true,
      createdAt: true,
      updatedAt: true,
      _count: { select: { tasks: true } },
    },
  });
  if (projects.length === 0) return [];

  const ids = projects.map((project) => project.id);
  const doneCounts = await prisma.task.groupBy({
    by: ['projectId'],
    where: { projectId: { in: ids }, status: 'DONE' },
    _count: { _all: true },
  });
  const doneByProject = new Map(doneCounts.map((row) => [row.projectId, row._count._all]));

  return projects.map((project) => {
    const total = project._count.tasks;
    const done = doneByProject.get(project.id) ?? 0;
    return {
      id: project.id,
      name: project.name,
      division: project.division,
      description: project.description,
      status: project.status,
      archivedAt: project.archivedAt ? project.archivedAt.toISOString() : null,
      createdAt: project.createdAt.toISOString(),
      updatedAt: project.updatedAt.toISOString(),
      taskTotal: total,
      taskDone: done,
      progress: projectProgress(done, total),
    };
  });
}

export interface ProjectAccess {
  readonly project: ProjectRecord;
  readonly membership: TeamMembership;
}

/**
 * Load a project + verify the user's membership in the project's owning team.
 * Returns null (→ 404) when the project does not exist, the user is not a member
 * of the owning team, or the project is archived and the user is not an ADMIN
 * (archive is ADMIN-only; MEMBER must not know the project exists).
 */
export async function getProjectAccess(
  projectId: string,
  userId: string,
  activeTeamId: string,
): Promise<ProjectAccess | null> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: PROJECT_SELECT,
  });
  if (!project) return null;
  if (project.teamId !== activeTeamId) return null;
  const membership = await getMembership(userId, project.teamId);
  if (!membership) return null;
  if (project.archivedAt !== null && membership.role !== 'ADMIN') return null;
  return { project, membership };
}

export async function getProjectDetail(projectId: string): Promise<ProjectDetail | null> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: PROJECT_SELECT,
  });
  if (!project) return null;
  const [total, done] = await Promise.all([
    prisma.task.count({ where: { projectId } }),
    prisma.task.count({ where: { projectId, status: 'DONE' } }),
  ]);
  return toDetail(project, total, done);
}

function isProjectNameConflict(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const code = (error as { code?: unknown }).code;
  if (code === 'P2002') return true;
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes('Project_team_name_lower_key') ||
    message.includes('23505') ||
    message.toLowerCase().includes('duplicate key')
  );
}

export type CreateProjectResult =
  | { readonly ok: true; readonly project: ProjectDetail }
  | { readonly ok: false; readonly code: 'DUPLICATE_NAME' | 'DIVISION_NOT_FOUND' };

export async function createProject(
  teamId: string,
  userId: string,
  input: ProjectInput,
): Promise<CreateProjectResult> {
  if (
    input.divisionId !== null &&
    !(await divisionExistsInTeam(prisma, teamId, input.divisionId))
  ) {
    return { ok: false, code: 'DIVISION_NOT_FOUND' };
  }
  try {
    const project = await prisma.project.create({
      data: {
        teamId,
        divisionId: input.divisionId,
        name: input.name,
        description: input.description,
        status: input.status,
        createdById: userId,
      },
      select: PROJECT_SELECT,
    });
    return { ok: true, project: toDetail(project, 0, 0) };
  } catch (error) {
    if (isProjectNameConflict(error)) return { ok: false, code: 'DUPLICATE_NAME' };
    throw error;
  }
}

export type UpdateProjectResult =
  | { readonly ok: true; readonly project: ProjectDetail }
  | {
      readonly ok: false;
      readonly code: 'DUPLICATE_NAME' | 'NOT_FOUND' | 'DIVISION_NOT_FOUND';
    };

export async function updateProject(
  projectId: string,
  teamId: string,
  input: Partial<ProjectInput>,
): Promise<UpdateProjectResult> {
  if (
    input.divisionId !== undefined &&
    input.divisionId !== null &&
    !(await divisionExistsInTeam(prisma, teamId, input.divisionId))
  ) {
    return { ok: false, code: 'DIVISION_NOT_FOUND' };
  }
  try {
    const result = await prisma.project.updateMany({
      where: { id: projectId, teamId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.divisionId !== undefined ? { divisionId: input.divisionId } : {}),
      },
    });
    if (result.count === 0) return { ok: false, code: 'NOT_FOUND' };
  } catch (error) {
    if (isProjectNameConflict(error)) return { ok: false, code: 'DUPLICATE_NAME' };
    throw error;
  }
  const detail = await getProjectDetail(projectId);
  if (!detail) return { ok: false, code: 'NOT_FOUND' };
  return { ok: true, project: detail };
}

export type ArchiveProjectResult =
  | { readonly ok: true; readonly project: ProjectDetail }
  | { readonly ok: false; readonly code: 'NOT_FOUND' };

export async function setProjectArchived(
  projectId: string,
  teamId: string,
  archived: boolean,
  now: Date = new Date(),
): Promise<ArchiveProjectResult> {
  const result = await prisma.project.updateMany({
    where: {
      id: projectId,
      teamId,
      archivedAt: archived ? null : { not: null },
    },
    data: { archivedAt: archived ? now : null },
  });
  if (result.count === 0) {
    // Already in the requested state → idempotent; otherwise the project does not exist.
    const existing = await prisma.project.findFirst({
      where: { id: projectId, teamId },
      select: { id: true },
    });
    if (!existing) return { ok: false, code: 'NOT_FOUND' };
  }
  const detail = await getProjectDetail(projectId);
  if (!detail) return { ok: false, code: 'NOT_FOUND' };
  return { ok: true, project: detail };
}

export interface ProjectFileSummary {
  readonly id: string;
  readonly filename: string;
  readonly mimeType: string;
  readonly size: number;
  readonly createdAt: string;
}

/** List project image files (without the BYTEA content so responses stay light). */
export async function listProjectFiles(projectId: string): Promise<ProjectFileSummary[]> {
  const files = await prisma.projectFile.findMany({
    where: { projectId },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { id: true, filename: true, mimeType: true, size: true, createdAt: true },
  });
  return files.map((file) => ({
    id: file.id,
    filename: file.filename,
    mimeType: file.mimeType,
    size: file.size,
    createdAt: file.createdAt.toISOString(),
  }));
}

export async function getProjectFile(
  projectId: string,
  fileId: string,
): Promise<{
  readonly filename: string;
  readonly mimeType: string;
  readonly data: Uint8Array;
} | null> {
  const file = await prisma.projectFile.findFirst({
    where: { id: fileId, projectId },
    select: { filename: true, mimeType: true, data: true },
  });
  if (!file) return null;
  return { filename: file.filename, mimeType: file.mimeType, data: file.data };
}

export type ProjectFileCreateResult =
  | { readonly ok: true; readonly file: ProjectFileSummary }
  | { readonly ok: false; readonly code: 'NOT_FOUND' };

export async function createProjectFile(
  projectId: string,
  teamId: string,
  input: {
    readonly filename: string;
    readonly mimeType: string;
    readonly data: Uint8Array<ArrayBuffer>;
  },
): Promise<ProjectFileCreateResult> {
  const project = await prisma.project.findFirst({
    where: { id: projectId, teamId },
    select: { id: true },
  });
  if (!project) return { ok: false, code: 'NOT_FOUND' };

  const file = await prisma.projectFile.create({
    data: {
      projectId,
      filename: input.filename,
      mimeType: input.mimeType,
      size: input.data.length,
      data: input.data,
    },
    select: { id: true, filename: true, mimeType: true, size: true, createdAt: true },
  });
  return {
    ok: true,
    file: {
      id: file.id,
      filename: file.filename,
      mimeType: file.mimeType,
      size: file.size,
      createdAt: file.createdAt.toISOString(),
    },
  };
}

export type ProjectFileDeleteResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly code: 'NOT_FOUND' };

export async function deleteProjectFile(
  projectId: string,
  teamId: string,
  fileId: string,
): Promise<ProjectFileDeleteResult> {
  const project = await prisma.project.findFirst({
    where: { id: projectId, teamId },
    select: { id: true },
  });
  if (!project) return { ok: false, code: 'NOT_FOUND' };

  const result = await prisma.projectFile.deleteMany({ where: { id: fileId, projectId } });
  if (result.count === 0) return { ok: false, code: 'NOT_FOUND' };
  return { ok: true };
}

/** Active project options for the shell global search (max 200, newest first). */
export async function listProjectOptions(
  teamId: string,
): Promise<Array<{ readonly id: string; readonly name: string }>> {
  return prisma.project.findMany({
    where: { teamId, archivedAt: null },
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    take: 200,
    select: { id: true, name: true },
  });
}
