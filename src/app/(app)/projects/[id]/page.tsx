import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BoardClient } from '@/components/board/board-client';
import { ArchiveAction } from '@/components/projects/archive-action';
import { ProjectFiles } from '@/components/projects/project-file';
import { ProjectStatus } from '@/components/projects/project-status';
import { EditProject } from '@/components/projects/edit-project';
import { Icon } from '@/components/shell/icons';
import { listDivisionOptions } from '@/server/divisions';
import { getProjectAccess, getProjectDetail, listProjectFiles } from '@/server/projects';
import { requireUser } from '@/server/auth';
import { listBoardTasks, listTeamMembers } from '@/server/tasks';
import { getWorkspaceContext } from '@/server/workspace';

export const metadata: Metadata = {
  title: 'Project details',
};

export const dynamic = 'force-dynamic';

interface Props {
  readonly params: Promise<{ readonly id: string }>;
}

export default async function ProjectDetailPage({ params }: Props) {
  const user = await requireUser();
  const { id } = await params;
  const context = await getWorkspaceContext(user.id);
  if (!context.activeTeam) notFound();
  const access = await getProjectAccess(id, user.id, context.activeTeam.teamId);
  if (!access) notFound();

  const { project, membership } = access;
  const archived = project.archivedAt !== null;
  const [detail, tasks, members, files, divisions] = await Promise.all([
    getProjectDetail(project.id),
    listBoardTasks(project.id, project.teamId),
    listTeamMembers(project.teamId),
    listProjectFiles(project.id),
    listDivisionOptions(project.teamId),
  ]);
  if (!detail) notFound();

  const teamName =
    context.memberships.find((m) => m.teamId === project.teamId)?.teamName ?? 'Team';
  const { progress } = detail;

  return (
    <div className="page">
      <Link href="/projects" className="back">
        <Icon name="chevronLeft" size={15} />
        All projects
      </Link>

      <header className="detail-header">
        <div className="page-title">
          <p className="eyebrow">{teamName}</p>
          <h1>{project.name}</h1>
          {project.description ? <p className="page-sub">{project.description}</p> : null}
          <div className="detail-meta">
            <ProjectStatus status={detail.status} />
            {detail.division ? (
              <span className="badge outline">
                <Icon name="division" size={13} />
                {detail.division.name}
              </span>
            ) : null}
            {archived ? (
              <span className="badge warning">
                <Icon name="lock" size={13} />
                Archived · read only
              </span>
            ) : null}
            <span className="badge outline">
              Your role: {membership.role === 'ADMIN' ? 'Admin' : 'Member'}
            </span>
          </div>
          <div className="detail-progress">
            <div className="progress-row">
              {progress.total > 0 ? (
                <span>
                  {progress.done} of {progress.total} tasks done
                </span>
              ) : null}
              <strong>{progress.label}</strong>
            </div>
            <div
              className="bar"
              role="progressbar"
              aria-label="Project progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress.percent ?? 0}
              aria-valuetext={progress.label}
            >
              <i style={{ width: `${progress.percent ?? 0}%` }} />
            </div>
          </div>
        </div>

        <div className="page-actions">
          {membership.role === 'ADMIN' && !archived ? (
            <EditProject
              project={{
                id: detail.id,
                name: detail.name,
                description: detail.description,
                status: detail.status,
                divisionId: detail.division?.id ?? null,
              }}
              divisions={divisions}
            />
          ) : null}
          {membership.role === 'ADMIN' ? (
            <ArchiveAction projectId={project.id} projectName={project.name} archived={archived} />
          ) : null}
          {!archived ? (
            <Link href={`/board?project=${project.id}`} className="button">
              <Icon name="board" size={16} />
              Open in Board
            </Link>
          ) : null}
        </div>
      </header>

      <BoardClient
        key={project.id}
        project={{ id: project.id, name: project.name, archivedAt: archived ? 'archive' : null }}
        initialTasks={tasks}
        members={members}
        readOnly={archived}
      />

      <ProjectFiles projectId={project.id} initialFiles={files} readOnly={archived} />
    </div>
  );
}
