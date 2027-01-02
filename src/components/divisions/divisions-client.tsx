'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Dialog } from '@/components/shell/dialog';
import { Icon } from '@/components/shell/icons';
import { useAnnounce } from '@/components/shell/providers';
import type { TeamRole } from '@/domain/teams';
import { deleteJson, patchJson, postJson } from '@/lib/http-client';

export interface DivisionItem {
  readonly id: string;
  readonly teamId: string;
  readonly name: string;
  readonly description: string | null;
  readonly memberCount: number;
  readonly projectCount: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

interface Props {
  readonly teamName: string;
  readonly role: TeamRole;
  readonly divisions: readonly DivisionItem[];
}

/** Divisions management page. All members can view; ADMIN can create/edit/delete. */
export function DivisionsClient({ teamName, role, divisions }: Props) {
  const router = useRouter();
  const announce = useAnnounce();
  const admin = role === 'ADMIN';

  const [formMode, setFormMode] = useState<'create' | 'edit' | null>(null);
  const [editTarget, setEditTarget] = useState<DivisionItem | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<DivisionItem | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletePending, setDeletePending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  function openCreate() {
    setName('');
    setDescription('');
    setFieldErrors({});
    setFormError(null);
    setEditTarget(null);
    setFormMode('create');
  }

  function openEdit(division: DivisionItem) {
    setName(division.name);
    setDescription(division.description ?? '');
    setFieldErrors({});
    setFormError(null);
    setEditTarget(division);
    setFormMode('edit');
  }

  function closeForm() {
    if (pending) return;
    setFormMode(null);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setFieldErrors({});
    setFormError(null);

    const payload = {
      name,
      description: description.trim().length === 0 ? null : description,
    };
    const isEdit = formMode === 'edit' && editTarget !== null;
    const result = isEdit
      ? await patchJson<{ division: DivisionItem }>(
          `/api/divisions/${editTarget.id}`,
          payload,
        )
      : await postJson<{ division: DivisionItem }>('/api/divisions', payload);

    setPending(false);
    if (!result.ok) {
      if (result.error.fields && Object.keys(result.error.fields).length > 0) {
        setFieldErrors(result.error.fields);
      } else if (result.status === 403) {
        setFormError('Only team admins can manage divisions.');
      } else {
        setFormError(result.error.message ?? 'Failed to save division. Try again.');
      }
      return;
    }

    const saved = result.data.division;
    setFormMode(null);
    announce(isEdit ? `Division ${saved.name} updated.` : `Division ${saved.name} created.`);
    router.refresh();
  }

  function openDelete(division: DivisionItem) {
    setDeleteError(null);
    setDeleteTarget(division);
  }

  function closeDelete() {
    if (deletePending) return;
    setDeleteTarget(null);
  }

  async function remove() {
    const target = deleteTarget;
    if (!target || deletePending) return;
    setDeletePending(true);
    setDeleteError(null);
    const result = await deleteJson<{ ok: boolean; id: string }>(`/api/divisions/${target.id}`);
    setDeletePending(false);
    if (!result.ok) {
      setDeleteError(result.error.message ?? 'Failed to delete division. Try again.');
      return;
    }
    setDeleteTarget(null);
    announce(`Division ${target.name} deleted. Members and projects were unassigned.`);
    router.refresh();
  }

  async function quickDelete(division: DivisionItem) {
    if (deletePending) return;
    setActionError(null);
    openDelete(division);
  }

  return (
    <>
      <header className="page-header">
        <div className="page-title">
          <p className="eyebrow">{teamName}</p>
          <h1>Divisions</h1>
          <p className="page-sub">
            {divisions.length} {divisions.length === 1 ? 'division' : 'divisions'} in this team.
            {' '}
            {admin
              ? 'Create divisions to group members and projects. Deleting a division does not delete its members or projects.'
              : 'Admins manage divisions; all members can view them and filter projects by division.'}
          </p>
        </div>
        {admin ? (
          <div className="page-actions">
            <button type="button" className="button button-primary" onClick={openCreate}>
              <Icon name="plus" size={16} />
              New division
            </button>
          </div>
        ) : null}
      </header>

      {actionError ? (
        <div className="form-alert error" role="alert">
          <Icon name="alert" size={16} />
          <span>{actionError}</span>
        </div>
      ) : null}

      <section className="card" aria-labelledby="division-list-title">
        <div className="section-header">
          <div>
            <h2 id="division-list-title">Division list</h2>
            <p className="note">Division names are unique within a team.</p>
          </div>
        </div>

        {divisions.length === 0 ? (
          <div className="empty">
            <span className="empty-icon" aria-hidden="true">
              <Icon name="division" size={24} />
            </span>
            <h2>No divisions yet</h2>
            <p>
              {admin
                ? 'Create the first division, then assign members, invitations, or projects from their pages.'
                : 'The team admin has not created any divisions yet.'}
            </p>
          </div>
        ) : (
          <ul className="member-list">
            {divisions.map((division, index) => (
              <li key={division.id} className="member-row">
                <span className="av av-sm" data-tone={index % 6} aria-hidden="true">
                  {division.name.slice(0, 2).toUpperCase()}
                </span>
                <span className="member-text">
                  <strong>{division.name}</strong>
                  <span>
                    {division.description ? `${division.description} · ` : ''}
                    {division.memberCount} {division.memberCount === 1 ? 'member' : 'members'} ·{' '}
                    {division.projectCount} {division.projectCount === 1 ? 'project' : 'projects'}
                  </span>
                </span>
                {admin ? (
                  <div className="member-actions">
                    <button
                      type="button"
                      className="button button-small"
                      onClick={() => openEdit(division)}
                    >
                      <Icon name="edit" size={14} />
                      Edit
                    </button>
                    <button
                      type="button"
                      className="button button-small button-ghost"
                      aria-label={`Delete division ${division.name}`}
                      onClick={() => void quickDelete(division)}
                    >
                      <Icon name="trash" size={14} />
                      Delete
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <Dialog
        open={formMode !== null}
        close={closeForm}
        title={formMode === 'edit' ? 'Edit division' : 'New division'}
        description={
          formMode === 'edit'
            ? 'Update the division name or description. Changes apply to assigned members, invitations, and projects.'
            : 'Group members and projects under a recognizable division name. Names are unique within this team.'
        }
        size="md"
        footer={
          <>
            <button type="button" className="button" onClick={closeForm} disabled={pending}>
              Cancel
            </button>
            <button
              type="submit"
              form="form-division"
              className="button button-primary"
              disabled={pending}
            >
              {pending ? 'Saving...' : formMode === 'edit' ? 'Save changes' : 'Create division'}
            </button>
          </>
        }
      >
        <form id="form-division" className="form" onSubmit={save} noValidate>
          {formError ? (
            <div className="form-alert error" role="alert">
              <Icon name="alert" size={16} />
              <span>{formError}</span>
            </div>
          ) : null}
          <div className="form-field">
            <label className="form-label" htmlFor="division-name">
              Division name
            </label>
            <input
              id="division-name"
              name="name"
              className="form-input"
              type="text"
              value={name}
              maxLength={80}
              required
              autoComplete="off"
              autoFocus
              onChange={(event) => setName(event.target.value)}
              aria-invalid={fieldErrors.name ? true : undefined}
              aria-describedby={fieldErrors.name ? 'division-name-error' : undefined}
              disabled={pending}
            />
            {fieldErrors.name ? (
              <p id="division-name-error" className="form-error" role="alert">
                {fieldErrors.name}
              </p>
            ) : null}
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="division-description">
              Description <span className="form-hint">(optional)</span>
            </label>
            <textarea
              id="division-description"
              name="description"
              className="form-input"
              value={description}
              maxLength={500}
              rows={3}
              onChange={(event) => setDescription(event.target.value)}
              aria-invalid={fieldErrors.description ? true : undefined}
              aria-describedby={
                fieldErrors.description ? 'division-description-error' : undefined
              }
              disabled={pending}
            />
            {fieldErrors.description ? (
              <p id="division-description-error" className="form-error" role="alert">
                {fieldErrors.description}
              </p>
            ) : null}
          </div>
        </form>
      </Dialog>

      <Dialog
        open={deleteTarget !== null}
        close={closeDelete}
        title={deleteTarget ? `Delete ${deleteTarget.name}?` : 'Delete division'}
        description={
          deleteTarget
            ? `${deleteTarget.memberCount} ${deleteTarget.memberCount === 1 ? 'member' : 'members'} and ${deleteTarget.projectCount} ${deleteTarget.projectCount === 1 ? 'project' : 'projects'} will become unassigned.`
            : undefined
        }
        size="sm"
        footer={
          <>
            <button type="button" className="button" onClick={closeDelete} disabled={deletePending}>
              Cancel
            </button>
            <button
              type="button"
              className="button button-danger"
              disabled={deletePending}
              onClick={() => void remove()}
            >
              {deletePending ? 'Deleting...' : 'Delete division'}
            </button>
          </>
        }
      >
        <div className="form">
          {deleteError ? (
            <div className="form-alert error" role="alert">
              <Icon name="alert" size={16} />
              <span>{deleteError}</span>
            </div>
          ) : null}
          <p className="form-hint">
            Existing members, invitations, and projects are kept. They simply no longer belong to
            a division.
          </p>
        </div>
      </Dialog>
    </>
  );
}
