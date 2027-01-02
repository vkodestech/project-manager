import { isProjectStatus } from '@/domain/projects';
import type { Metadata } from 'next';
import { CreateInitialTeam } from '@/components/projects/create-initial-team';
import { ProjectList } from '@/components/projects/projects-client';
import { SelectActiveTeam } from '@/components/shell/select-active-team';
import { listDivisionOptions } from '@/server/divisions';
import { listProjects } from '@/server/projects';
import { requireUser } from '@/server/auth';
import { getWorkspaceContext } from '@/server/workspace';

export const metadata: Metadata = {
  title: 'Projects',
};

export const dynamic = 'force-dynamic';

interface Props {
  readonly searchParams: Promise<{
    readonly archived?: string;
    readonly status?: string;
    readonly divisionId?: string;
  }>;
}

export default async function ProjectsPage({ searchParams }: Props) {
  const user = await requireUser();
  const [context, params] = await Promise.all([getWorkspaceContext(user.id), searchParams]);

  if (!context.activeTeam) {
    if (context.memberships.length > 0) {
      return (
        <div className="page">
          <header className="page-header">
            <div className="page-title">
              <p className="eyebrow">Get started</p>
              <h1>Select active team</h1>
              <p className="page-sub">
                The saved active team on this device is no longer available. Select a team you still
                belong to in order to view its projects.
              </p>
            </div>
          </header>
          <SelectActiveTeam teams={context.memberships} />
        </div>
      );
    }
    return (
      <div className="page page-start">
        <header className="page-header">
          <div className="page-title">
            <p className="eyebrow">Get started</p>
            <h1>Create your first team</h1>
            <p className="page-sub">
              Projects and tasks always live inside a team. Name your team to start managing
              projects; you automatically become the team admin and can invite other members later.
            </p>
          </div>
        </header>
        <CreateInitialTeam />
      </div>
    );
  }

  const role = context.activeTeam.role;
  // The archive filter is for ADMIN only; a MEMBER who appends ?archived=1 still sees the active list.
  const archived = params.archived === '1' && role === 'ADMIN';
  const status = params.status && isProjectStatus(params.status) ? params.status : undefined;
  const divisions = await listDivisionOptions(context.activeTeam.teamId);
  const divisionId =
    params.divisionId && divisions.some((division) => division.id === params.divisionId)
      ? params.divisionId
      : undefined;
  const projects = await listProjects(context.activeTeam.teamId, {
    archived: archived,
    ...(status ? { status } : {}),
    ...(divisionId ? { divisionId } : {}),
  });

  return (
    <div className="page">
      <ProjectList
        projects={projects}
        role={role}
        archived={archived}
        teamName={context.activeTeam.teamName}
        statusFilter={status ?? ''}
        divisionFilter={divisionId ?? ''}
        divisions={divisions}
      />
    </div>
  );
}
