import type { Metadata } from 'next';
import Link from 'next/link';
import { ManageMembers } from '@/components/members/members-client';
import { Icon } from '@/components/shell/icons';
import { SelectActiveTeam } from '@/components/shell/select-active-team';
import { requireUser } from '@/server/auth';
import { listDivisionOptions } from '@/server/divisions';
import { listTeamMembers } from '@/server/tasks';
import { listTeamInvitations } from '@/server/team-invitations';
import { getWorkspaceContext } from '@/server/workspace';

export const metadata: Metadata = {
  title: 'Members',
};

export const dynamic = 'force-dynamic';

export default async function MembersPage() {
  const user = await requireUser();
  const context = await getWorkspaceContext(user.id);

  if (!context.activeTeam) {
    if (context.memberships.length > 0) {
      return (
        <div className="page">
          <header className="page-header">
            <div className="page-title">
              <p className="eyebrow">Members</p>
              <h1>Team members</h1>
              <p className="page-sub">
                The saved active team is no longer available. Select a team you still belong to in
                order to view its members.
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
            <p className="eyebrow">Members</p>
            <h1>Team members</h1>
            <p className="page-sub">Team members will appear here after you create a team.</p>
          </div>
        </header>
        <div className="card">
          <div className="empty">
            <span className="empty-icon" aria-hidden="true">
              <Icon name="users" size={24} />
            </span>
            <h2>No team yet</h2>
            <p>Create your first team to start managing members and their roles.</p>
            <Link href="/projects" className="button button-primary">
              Go to Projects
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const team = context.activeTeam;
  const [members, invitations, divisions] = await Promise.all([
    listTeamMembers(team.teamId),
    team.role === 'ADMIN' ? listTeamInvitations(team.teamId) : Promise.resolve([]),
    listDivisionOptions(team.teamId),
  ]);

  return (
    <div className="page">
      <ManageMembers
        teamName={team.teamName}
        currentUserId={user.id}
        role={team.role}
        members={members}
        invitations={invitations}
        divisions={divisions}
      />
    </div>
  );
}
