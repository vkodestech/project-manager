'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { postJson } from '@/lib/http-client';
import type { TeamSummary } from './team-picker';
import { Icon } from './icons';
import { useAnnounce } from './providers';

interface Props {
  readonly teams: readonly TeamSummary[];
}

/**
 * Recovery when the `pm_team` cookie points to a team the user no longer belongs to.
 * Pages and APIs both reject an invalid active team; this component gives a way
 * to choose a team the user is still a member of.
 */
export function SelectActiveTeam({ teams }: Props) {
  const router = useRouter();
  const announce = useAnnounce();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function select(team: TeamSummary) {
    if (pendingId) return;
    setPendingId(team.teamId);
    setError(null);
    const result = await postJson<{ teamId: string }>('/api/teams/active', { teamId: team.teamId });
    if (!result.ok) {
      setPendingId(null);
      setError(result.error.message ?? 'Failed to select team. Try again.');
      return;
    }
    announce(`Active team switched to ${team.teamName}.`);
    router.push('/projects');
    router.refresh();
  }

  return (
    <div className="card">
      <div className="empty">
        <span className="empty-icon" aria-hidden="true">
          <Icon name="users" size={24} />
        </span>
        <h2>Teams you belong to</h2>
        <p>
          The active team saved on this device is no longer available. Select one of the teams you
          still belong to in order to continue.
        </p>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="page-actions">
          {teams.map((team) => (
            <button
              key={team.teamId}
              type="button"
              className="button button-primary"
              disabled={pendingId !== null}
              aria-busy={pendingId === team.teamId || undefined}
              onClick={() => void select(team)}
            >
              {pendingId === team.teamId ? 'Selecting...' : `Select ${team.teamName}`}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
