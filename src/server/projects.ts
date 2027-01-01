import 'server-only';
import { prisma } from '@/lib/db';
import type { TeamMembership } from '@/domain/authz';
import { projectProgress, type ProjectInput, type ProjectProgress } from '@/domain/projects';
import { getMembership } from './workspace';

export interface ProjectRecord {
  readonly id: string;
  readonly teamId: string;
  readonly name: string;
  readonly description: string | null;
  readonly archivedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface ProjectListItem {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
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
  name: true,
  description: true,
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
    description: project.description,
    archivedAt: project.archivedAt ? project.archivedAt.toISOString() : null,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
    taskTotal,
    taskDone,
    progress: projectProgress(taskDone, taskTotal),
  };
}

/** Daftar proyek satu tim (aktif atau arsip) beserta jumlah tugas & progres. */
export async function listProjects(
  teamId: string,
  options: { readonly archived: boolean },
): Promise<ProjectListItem[]> {
  const projects = await prisma.project.findMany({
    where: { teamId, archivedAt: options.archived ? { not: null } : null },
    orderBy: options.archived
      ? [{ archivedAt: 'desc' }, { id: 'asc' }]
      : [{ createdAt: 'desc' }, { id: 'asc' }],
    select: {
      id: true,
      name: true,
      description: true,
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
      description: project.description,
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
 * Muat proyek + verifikasi keanggotaan pengguna pada tim pemilik proyek.
 * Mengembalikan null (→ 404) bila proyek tidak ada, pengguna bukan anggota tim
 * pemilik, atau proyek diarsipkan dan pengguna bukan ADMIN (arsip hanya untuk
 * ADMIN; MEMBER tidak boleh tahu proyek itu ada).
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
  | { readonly ok: false; readonly code: 'DUPLICATE_NAME' };

export async function createProject(
  teamId: string,
  userId: string,
  input: ProjectInput,
): Promise<CreateProjectResult> {
  try {
    const project = await prisma.project.create({
      data: {
        teamId,
        name: input.name,
        description: input.description,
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
  | { readonly ok: false; readonly code: 'DUPLICATE_NAME' | 'NOT_FOUND' };

export async function updateProject(
  projectId: string,
  teamId: string,
  input: Partial<ProjectInput>,
): Promise<UpdateProjectResult> {
  try {
    const result = await prisma.project.updateMany({
      where: { id: projectId, teamId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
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
    // Sudah dalam keadaan yang diminta → idempoten; selain itu proyek tidak ada.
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

/** Pilihan proyek aktif untuk pencarian global di shell (maks. 200, terbaru dulu). */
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
