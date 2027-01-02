import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Icon } from '@/components/shell/icons';
import { SelectActiveTeam } from '@/components/shell/select-active-team';
import { WorkspaceSettings } from '@/components/workspace/workspace-client';
import { requireUser } from '@/server/auth';
import { getWorkspaceOverview } from '@/server/team-settings';
import { getWorkspaceContext } from '@/server/workspace';

export const metadata: Metadata = {
  title: 'Workspace settings',
};

export const dynamic = 'force-dynamic';

export default async function WorkspacePage() {
  const user = await requireUser();
  const context = await getWorkspaceContext(user.id);

  if (!context.activeTeam) {
    if (context.memberships.length > 0) {
      return (
        <div className="page">
          <header className="page-header">
            <div className="page-title">
              <p className="eyebrow">Workspace</p>
              <h1>Manage workspace</h1>
              <p className="page-sub">
                The saved active workspace is no longer available. Select a workspace you still
                belong to in order to manage it.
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
            <p className="eyebrow">Workspace</p>
            <h1>Manage workspace</h1>
            <p className="page-sub">Workspace settings will appear here after you create a team.</p>
          </div>
        </header>
        <div className="card">
          <div className="empty">
            <span className="empty-icon" aria-hidden="true">
              <Icon name="settings" size={24} />
            </span>
            <h2>No workspace yet</h2>
            <p>Create your first team to start managing workspace settings and members.</p>
            <Link href="/projects" className="button button-primary">
              Go to Projects
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const team = context.activeTeam;
  const overview = await getWorkspaceOverview(team.teamId);
  if (!overview) redirect('/projects');

  return (
    <div className="page">
      <WorkspaceSettings
        teamId={overview.id}
        teamName={overview.name}
        role={team.role}
        createdAt={overview.createdAt}
        memberCount={overview.memberCount}
        projectCount={overview.projectCount}
        taskCount={overview.taskCount}
      />
    </div>
  );
}
