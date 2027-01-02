import type { Metadata } from 'next';
import Link from 'next/link';
import { BoardClient } from '@/components/board/board-client';
import { SelectActiveTeam } from '@/components/shell/select-active-team';
import { SelectMenu } from '@/components/shell/select-menu';
import { Icon } from '@/components/shell/icons';
import { listProjects } from '@/server/projects';
import { requireUser } from '@/server/auth';
import { listBoardTasks, listTeamMembers } from '@/server/tasks';
import { getWorkspaceContext } from '@/server/workspace';

export const metadata: Metadata = {
  title: 'Board',
};

export const dynamic = 'force-dynamic';

interface Props {
  readonly searchParams: Promise<{ readonly project?: string }>;
}

export default async function BoardPage({ searchParams }: Props) {
  const user = await requireUser();
  const [context, params] = await Promise.all([getWorkspaceContext(user.id), searchParams]);

  if (!context.activeTeam) {
    if (context.memberships.length > 0) {
      return (
        <div className="page">
          <header className="page-header">
            <div className="page-title">
              <p className="eyebrow">Board</p>
              <h1>Board</h1>
              <p className="page-sub">
                The saved active team is no longer available. Select a team you still belong to in
                order to open its Board.
              </p>
            </div>
          </header>
          <SelectActiveTeam teams={context.memberships} />
        </div>
      );
    }
    return (
      <div className="page">
        <header className="page-header">
          <div className="page-title">
            <p className="eyebrow">Board</p>
            <h1>Board</h1>
            <p className="page-sub">Board shows tasks from active projects in your team.</p>
          </div>
        </header>
        <div className="card">
          <div className="empty">
            <span className="empty-icon" aria-hidden="true">
              <Icon name="project" size={24} />
            </span>
            <h2>No team yet</h2>
            <p>Create your first team first, then add a project to start using Board.</p>
            <Link href="/projects" className="button button-primary">
              Go to Projects
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const teamId = context.activeTeam.teamId;
  const projects = await listProjects(teamId, { archived: false });
  const selected =
    projects.find((project) => project.id === params.project) ?? projects[0] ?? null;

  if (!selected) {
    return (
      <div className="page">
        <header className="page-header">
          <div className="page-title">
            <p className="eyebrow">{context.activeTeam.teamName}</p>
            <h1>Board</h1>
            <p className="page-sub">Select a project to view its four-column task board.</p>
          </div>
        </header>
        <div className="card">
          <div className="empty">
            <span className="empty-icon" aria-hidden="true">
              <Icon name="board" size={24} />
            </span>
            <h2>No active projects yet</h2>
            <p>
              Board shows tasks from active projects. Create a project first, then come back here
              to manage its tasks.
            </p>
            <Link href="/projects" className="button button-primary">
              Go to Projects
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const [tasks, members] = await Promise.all([
    listBoardTasks(selected.id, teamId),
    listTeamMembers(teamId),
  ]);
  const { progress } = selected;

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-title">
          <p className="eyebrow">{context.activeTeam.teamName}</p>
          <h1>Board</h1>
          <p className="page-sub">
            {selected.name} ·{' '}
            {progress.total > 0 ? `${progress.done} of ${progress.total} tasks done · ` : ''}
            {progress.label}
          </p>
        </div>
        <div className="page-actions">
          <Link href={`/projects/${selected.id}`} className="button">
            <Icon name="project" size={16} />
            Project details
          </Link>
        </div>
      </header>

      {projects.length > 1 ? (
        <form method="get" action="/board" className="project-select">
          <label id="project-select-label" htmlFor="project-select">Project</label>
          <SelectMenu
            key={selected.id}
            id="project-select"
            name="project"
            defaultValue={selected.id}
            labelledBy="project-select-label"
            options={projects.map((project) => ({
              value: project.id,
              label: project.name,
            }))}
          />
          <button type="submit" className="button">
            Show
          </button>
        </form>
      ) : null}

      <BoardClient
        key={selected.id}
        project={{ id: selected.id, name: selected.name, archivedAt: null }}
        initialTasks={tasks}
        members={members}
        readOnly={false}
      />
    </div>
  );
}
