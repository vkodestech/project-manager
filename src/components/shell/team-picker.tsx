'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { postJson } from '@/lib/http-client';
import { Icon } from './icons';
import { cn, initials } from './format';
import { useAnnounce } from './providers';
import { useDismiss } from './use-dismiss';

export interface TeamSummary {
  readonly teamId: string;
  readonly teamName: string;
  readonly teamSlug: string;
  readonly role: 'ADMIN' | 'MEMBER';
}

export const ROLE_LABELS: Record<'ADMIN' | 'MEMBER', string> = {
  ADMIN: 'Admin',
  MEMBER: 'Member',
};

interface Props {
  readonly teams: readonly TeamSummary[];
  readonly activeTeamId: string | null;
  /** Called after the active team is changed/created, e.g. to close the mobile drawer. */
  readonly onDone?: () => void;
}

export function TeamPicker({ teams, activeTeamId, onDone }: Props) {
  const router = useRouter();
  const announce = useAnnounce();
  const idPanel = useId();
  const idInput = useId();
  const [open, setOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(teams.length === 0);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const active = teams.find((t) => t.teamId === activeTeamId) ?? null;

  useDismiss(ref, open, () => setOpen(false), triggerRef);

  useEffect(() => {
    if (open && formOpen) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open, formOpen]);

  async function selectTeam(teamId: string) {
    if (pending) return;
    if (teamId === active?.teamId) {
      setOpen(false);
      return;
    }
    setPending(true);
    setError(null);
    const target = teams.find((t) => t.teamId === teamId);
    const result = await postJson<{ teamId: string }>('/api/teams/active', { teamId });
    setPending(false);
    if (!result.ok) {
      setError(result.error.message ?? 'Failed to switch team. Try again.');
      return;
    }
    setOpen(false);
    setFormOpen(false);
    announce(`Active team switched to ${target?.teamName ?? 'new team'}.`);
    onDone?.();
    router.push('/projects');
    router.refresh();
  }

  async function createTeam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    const result = await postJson<{ team: { id: string; name: string } }>('/api/teams', {
      name: name,
    });
    setPending(false);
    if (!result.ok) {
      setError(
        result.error.fields?.name ??
          result.error.message ??
          'Failed to create team. Check your details.',
      );
      return;
    }
    setName('');
    setOpen(false);
    setFormOpen(false);
    announce(`Team ${result.data.team.name} created. You are now an admin of this team.`);
    onDone?.();
    router.push('/projects');
    router.refresh();
  }

  if (teams.length === 0) {
    return (
      <div className="workspace">
        <button
          type="button"
          className="workspace-trigger"
          aria-expanded={formOpen}
          aria-controls={formOpen ? idPanel : undefined}
          onClick={() => setFormOpen((v) => !v)}
        >
          <span className="workspace-icon" aria-hidden="true">
            <Icon name="plus" size={16} />
          </span>
          <span className="workspace-text">
            <strong>No teams yet</strong>
            <span>Create your first team</span>
          </span>
          <Icon name={formOpen ? 'chevronUp' : 'chevronDown'} size={16} />
        </button>
        {formOpen ? (
          <form className="workspace-menu workspace-form" id={idPanel} onSubmit={createTeam}>
            <label className="form-label" htmlFor={idInput}>
              New team name
            </label>
            <input
              ref={inputRef}
              id={idInput}
              className="form-input"
              type="text"
              value={name}
              maxLength={80}
              placeholder="e.g. Product Team"
              autoComplete="off"
              onChange={(event) => setName(event.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${idInput}-error` : undefined}
              disabled={pending}
            />
            {error ? (
              <p className="form-error" id={`${idInput}-error`} role="alert">
                {error}
              </p>
            ) : null}
            <div className="workspace-form-actions">
              <button type="submit" className="button button-small button-primary" disabled={pending}>
                {pending ? 'Creating...' : 'Create team'}
              </button>
            </div>
          </form>
        ) : null}
      </div>
    );
  }

  return (
    <div className="workspace" ref={ref}>
      <button
        ref={triggerRef}
        type="button"
        className="workspace-trigger"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={open ? idPanel : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        {active ? (
          <>
            <span className="workspace-icon" aria-hidden="true">
              {initials(active.teamName)}
            </span>
            <span className="workspace-text">
              <strong>{active.teamName}</strong>
              <span>{ROLE_LABELS[active.role]} · Workspace</span>
            </span>
          </>
        ) : (
          <>
            <span className="workspace-icon" aria-hidden="true">
              <Icon name="users" size={16} />
            </span>
            <span className="workspace-text">
              <strong>Select team</strong>
              <span>Active team unavailable</span>
            </span>
          </>
        )}
        <Icon name={open ? 'chevronUp' : 'chevronDown'} size={16} />
      </button>

      {open ? (
        <div className="workspace-menu" id={idPanel} role="group" aria-label="Select team">
          <p className="workspace-menu-title">Your teams</p>
          <ul className="workspace-list">
            {teams.map((team) => {
              const selected = active?.teamId === team.teamId;
              return (
                <li key={team.teamId}>
                  <button
                    type="button"
                    className={cn('workspace-option', selected && 'active')}
                    aria-current={selected ? 'true' : undefined}
                    disabled={pending}
                    onClick={() => void selectTeam(team.teamId)}
                  >
                    <span className="workspace-icon small" aria-hidden="true">
                      {initials(team.teamName)}
                    </span>
                    <span className="workspace-name">{team.teamName}</span>
                    <span className="workspace-role">{ROLE_LABELS[team.role]}</span>
                    {selected ? <Icon name="check" size={15} /> : null}
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="workspace-divider" />

          {formOpen ? (
            <form className="workspace-form" onSubmit={createTeam}>
              <label className="sr-only" htmlFor={idInput}>
                New team name
              </label>
              <input
                ref={inputRef}
                id={idInput}
                className="form-input"
                type="text"
                value={name}
                maxLength={80}
                placeholder="New team name"
                autoComplete="off"
                onChange={(event) => setName(event.target.value)}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${idInput}-error` : undefined}
                disabled={pending}
              />
              {error ? (
                <p className="form-error" id={`${idInput}-error`} role="alert">
                  {error}
                </p>
              ) : null}
              <div className="workspace-form-actions">
                <button type="submit" className="button button-small button-primary" disabled={pending}>
                  {pending ? 'Creating...' : 'Create team'}
                </button>
                <button
                  type="button"
                  className="button button-small button-ghost"
                  disabled={pending}
                  onClick={() => {
                    setFormOpen(false);
                    setError(null);
                    setName('');
                    triggerRef.current?.focus();
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              className="workspace-option"
              onClick={() => {
                setFormOpen(true);
                setError(null);
              }}
            >
              <Icon name="plus" size={15} />
              <span className="workspace-name">New team</span>
            </button>
          )}

          {active && !formOpen ? (
            <>
              <div className="workspace-divider" />
              <Link
                href="/workspace"
                className="workspace-option"
                onClick={() => {
                  setOpen(false);
                  onDone?.();
                }}
              >
                <Icon name="settings" size={15} />
                <span className="workspace-name">Manage workspace</span>
              </Link>
            </>
          ) : null}

          {!formOpen && error ? (
            <p className="form-error workspace-error" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
