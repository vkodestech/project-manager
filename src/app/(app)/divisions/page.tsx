import type { Metadata } from 'next';
import Link from 'next/link';
import { DivisionsClient } from '@/components/divisions/divisions-client';
import { Icon } from '@/components/shell/icons';
import { SelectActiveTeam } from '@/components/shell/select-active-team';
import { requireUser } from '@/server/auth';
import { listDivisions } from '@/server/divisions';
import { getWorkspaceContext } from '@/server/workspace';

export const metadata: Metadata = {
  title: 'Divisions',
};

export const dynamic = 'force-dynamic';

export default async function DivisionsPage() {
  const user = await requireUser();
  const context = await getWorkspaceContext(user.id);

  if (!context.activeTeam) {
    if (context.memberships.length > 0) {
      return (
        <div className="page">
          <header className="page-header">
            <div className="page-title">
              <p className="eyebrow">Divisions</p>
              <h1>Divisions</h1>
              <p className="page-sub">
                The saved active team is no longer available. Select a team you still belong to in
                order to view its divisions.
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
            <p className="eyebrow">Divisions</p>
            <h1>Divisions</h1>
            <p className="page-sub">Divisions will appear here after you create a team.</p>
          </div>
        </header>
        <div className="card">
          <div className="empty">
            <span className="empty-icon" aria-hidden="true">
              <Icon name="division" size={24} />
            </span>
            <h2>No team yet</h2>
            <p>Create your first team to start organizing members and projects into divisions.</p>
            <Link href="/projects" className="button button-primary">
              Go to Projects
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const team = context.activeTeam;
  const divisions = await listDivisions(team.teamId);

  return (
    <div className="page">
      <DivisionsClient teamName={team.teamName} role={team.role} divisions={divisions} />
    </div>
  );
}
