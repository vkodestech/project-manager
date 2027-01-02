'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useState, type FormEvent } from 'react';
import { Dialog } from '@/components/shell/dialog';
import { Icon } from '@/components/shell/icons';
import { useAnnounce } from '@/components/shell/providers';
import { TEAM_NAME_MAX, validateTeamName, type TeamRole } from '@/domain/teams';
import { deleteJson, patchJson } from '@/lib/http-client';

interface Props {
  readonly teamId: string;
  readonly teamName: string;
  readonly role: TeamRole;
  readonly createdAt: string;
  readonly memberCount: number;
  readonly projectCount: number;
  readonly taskCount: number;
}

const ROLE_LABELS: Record<TeamRole, string> = {
  ADMIN: 'Admin',
  MEMBER: 'Member',
};

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(date);
}

export function WorkspaceSettings({
  teamId,
  teamName,
  role,
  createdAt,
  memberCount,
  projectCount,
  taskCount,
}: Props) {
  const router = useRouter();
  const announce = useAnnounce();
  const admin = role === 'ADMIN';
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();

  const [savedName, setSavedName] = useState(teamName);
  const [name, setName] = useState(teamName);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!admin || saving) return;
    setSavedMessage(null);
    setFormError(null);

    const parsed = validateTeamName(name);
    if (!parsed.ok) {
      setFieldError(parsed.message);
      return;
    }
    setFieldError(null);
    setSaving(true);
    const result = await patchJson<{ team: { id: string; name: string } }>('/api/teams', {
      name: parsed.name,
    });
    setSaving(false);
    if (!result.ok) {
      if (result.error.fields?.name) {
        setFieldError(result.error.fields.name);
      } else {
        setFormError(result.error.message ?? 'Failed to update workspace. Try again.');
      }
      return;
    }

    const updatedName = result.data.team.name;
    setSavedName(updatedName);
    setName(updatedName);
    setSavedMessage(`Workspace name updated to ${updatedName}.`);
    announce(`Workspace name updated to ${updatedName}.`);
    router.refresh();
  }

  function openDelete() {
    setDeleteError(null);
    setDeleteOpen(true);
  }

  function closeDelete() {
    if (deleting) return;
    setDeleteOpen(false);
  }

  async function deleteWorkspace() {
    if (!admin || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    const result = await deleteJson<{ ok: boolean; nextTeamId: string | null }>('/api/teams');
    setDeleting(false);
    if (!result.ok) {
      setDeleteError(result.error.message ?? 'Failed to delete workspace. Try again.');
      return;
    }
    setDeleteOpen(false);
    announce(`Workspace ${savedName} deleted.`);
    router.push('/projects');
    router.refresh();
  }

  return (
    <>
      <header className="page-header">
        <div className="page-title">
          <p className="eyebrow">{savedName}</p>
          <h1>Manage workspace</h1>
          <p className="page-sub">
            View workspace details{admin ? ', update its name, and manage its lifecycle' : ''}.
            {admin
              ? ' You are an admin of this workspace.'
              : ' Only workspace admins can change these settings.'}
          </p>
        </div>
        <div className="page-actions">
          <Link href="/members" className="button">
            <Icon name="users" size={16} />
            Manage members
          </Link>
        </div>
      </header>

      <div className="workspace-layout">
        <section className="card" aria-labelledby="workspace-overview-title">
          <div className="section-header">
            <div>
              <h2 id="workspace-overview-title">Workspace overview</h2>
              <p className="note">Key details and usage for this workspace.</p>
            </div>
          </div>
          <dl className="workspace-stats">
            <div className="workspace-stat">
              <dt>Members</dt>
              <dd>{memberCount}</dd>
            </div>
            <div className="workspace-stat">
              <dt>Projects</dt>
              <dd>{projectCount}</dd>
            </div>
            <div className="workspace-stat">
              <dt>Tasks</dt>
              <dd>{taskCount}</dd>
            </div>
            <div className="workspace-stat">
              <dt>Your role</dt>
              <dd>{ROLE_LABELS[role]}</dd>
            </div>
          </dl>
          <p className="workspace-meta note">
            Created on {formatDate(createdAt)} · Workspace ID <code className="code">{teamId}</code>
          </p>
        </section>

        <section className="card" aria-labelledby="workspace-general-title">
          <div className="section-header">
            <div>
              <h2 id="workspace-general-title">General</h2>
              <p className="note">
                {admin
                  ? 'Change the name shown in the workspace picker and across the app.'
                  : 'Workspace details are read-only for members.'}
              </p>
            </div>
          </div>

          {admin ? (
            <form className="form workspace-settings-form" onSubmit={saveName} noValidate>
              {formError ? (
                <div className="form-alert error" role="alert">
                  <Icon name="alert" size={16} />
                  <span>{formError}</span>
                </div>
              ) : null}
              {savedMessage ? (
                <p className="form-alert success" role="status">
                  {savedMessage}
                </p>
              ) : null}
              <div className="form-field">
                <label className="form-label" htmlFor={inputId}>
                  Workspace name
                </label>
                <input
                  id={inputId}
                  name="name"
                  className="form-input"
                  type="text"
                  value={name}
                  maxLength={TEAM_NAME_MAX}
                  autoComplete="off"
                  required
                  disabled={saving}
                  aria-invalid={fieldError ? true : undefined}
                  aria-describedby={fieldError ? errorId : hintId}
                  onChange={(event) => {
                    setName(event.target.value);
                    setFieldError(null);
                    setSavedMessage(null);
                  }}
                />
                {fieldError ? (
                  <p id={errorId} className="form-error" role="alert">
                    {fieldError}
                  </p>
                ) : (
                  <p id={hintId} className="form-hint">
                    Use 1 to {TEAM_NAME_MAX} characters. Extra spaces are removed when saved.
                  </p>
                )}
              </div>
              <div className="form-actions">
                <button type="submit" className="button button-primary" disabled={saving}>
                  <Icon name="check" size={16} />
                  {saving ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </form>
          ) : (
            <div className="workspace-readonly">
              <p className="form-label">Workspace name</p>
              <p className="workspace-name-value">{savedName}</p>
              <p className="note">
                Only workspace admins can change the workspace name or delete the workspace.
                Contact an admin if you need changes.
              </p>
            </div>
          )}
        </section>

        {admin ? (
          <section className="card workspace-danger" aria-labelledby="workspace-danger-title">
            <div className="section-header">
              <div>
                <h2 id="workspace-danger-title">Danger zone</h2>
                <p className="note">
                  Permanently delete this workspace and everything inside it. This action cannot be
                  undone.
                </p>
              </div>
            </div>
            <div className="workspace-danger-body">
              <p className="note">
                All members lose access immediately. Projects, tasks, comments, checklists, files,
                memberships, and invitations are permanently deleted.
              </p>
              <button type="button" className="button button-danger" onClick={openDelete}>
                <Icon name="trash" size={16} />
                Delete workspace
              </button>
            </div>
          </section>
        ) : null}
      </div>

      {admin ? (
        <Dialog
          open={deleteOpen}
          close={closeDelete}
          title={`Delete ${savedName}?`}
          description="This permanently deletes the workspace and all of its projects, tasks, comments, checklists, files, members, and invitations. This action cannot be undone."
          size="sm"
          footer={
            <>
              <button
                type="button"
                className="button"
                onClick={closeDelete}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="button button-danger"
                onClick={() => void deleteWorkspace()}
                disabled={deleting}
              >
                {deleting ? 'Deleting workspace...' : 'Delete workspace'}
              </button>
            </>
          }
        >
          {deleteError ? (
            <div className="form-alert error" role="alert">
              <Icon name="alert" size={16} />
              <span>{deleteError}</span>
            </div>
          ) : (
            <p className="note">
              To keep the workspace but change its members, cancel and use Manage members instead.
            </p>
          )}
        </Dialog>
      ) : null}
    </>
  );
}
