'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { patchJson, postJson } from '@/lib/http-client';
import {
  PROJECT_STATUSES,
  PROJECT_STATUS_LABELS,
  type ProjectStatus,
} from '@/domain/projects';
import { Dialog } from '@/components/shell/dialog';
import { Icon } from '@/components/shell/icons';
import { useAnnounce } from '@/components/shell/providers';

export interface ProjectDivisionOption {
  readonly id: string;
  readonly name: string;
}

export interface ProjectFormTarget {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly status: ProjectStatus;
  readonly divisionId: string | null;
}

export interface SavedProject {
  readonly id: string;
  readonly name: string;
  readonly mode: 'create' | 'edit';
}

interface Props {
  readonly open: boolean;
  readonly mode: 'create' | 'edit';
  readonly project?: ProjectFormTarget | null;
  readonly divisions: readonly ProjectDivisionOption[];
  readonly close: () => void;
  readonly onSaved?: (project: SavedProject) => void;
}

const DUPLICATE_MESSAGE = 'Project name is already used in this team.';

/** Create/edit project dialog (name, description, and status). */
export function ProjectForm(props: Props) {
  if (!props.open) return null;
  return (
    <ProjectFormDialog
      key={`${props.mode}:${props.project?.id ?? 'new'}`}
      {...props}
    />
  );
}

function ProjectFormDialog({ open, mode, project, divisions, close, onSaved }: Props) {
  const router = useRouter();
  const announce = useAnnounce();
  const [name, setName] = useState(mode === 'edit' && project ? project.name : '');
  const [description, setDescription] = useState(
    mode === 'edit' && project ? project.description ?? '' : '',
  );
  const [status, setStatus] = useState<ProjectStatus>(
    mode === 'edit' && project ? project.status : 'ACTIVE',
  );
  const [divisionId, setDivisionId] = useState(
    mode === 'edit' && project ? project.divisionId ?? '' : '',
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const isEdit = mode === 'edit' && project !== null && project !== undefined;

  function safeClose() {
    if (pending) return;
    close();
  }

  function showSaveError(result: {
    readonly status: number;
    readonly error: { readonly code?: string; readonly message?: string; readonly fields?: Record<string, string> };
  }) {
    if (result.error.fields && Object.keys(result.error.fields).length > 0) {
      setFieldErrors(result.error.fields);
    } else if (result.status === 409) {
      setFieldErrors({ name: result.error.message ?? DUPLICATE_MESSAGE });
    } else if (result.status === 403) {
      setFormError('Only team admins can create or edit projects.');
    } else if (result.error.code === 'PROJECT_ARCHIVED') {
      setFormError('The project is archived and read-only.');
    } else {
      setFormError(result.error.message ?? 'Failed to save project. Try again.');
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setFieldErrors({});
    setFormError(null);

    const payload = {
      name: name,
      description: description.trim().length === 0 ? null : description,
      status,
      divisionId: divisionId.length > 0 ? divisionId : null,
    };

    const result =
      isEdit && project
        ? await patchJson<{ project: { id: string; name: string } }>(
            `/api/projects/${project.id}`,
            payload,
          )
        : await postJson<{ project: { id: string; name: string } }>('/api/projects', payload);

    setPending(false);
    if (!result.ok) {
      showSaveError(result);
      return;
    }

    const savedProject = result.data.project;
    announce(isEdit ? `Project ${savedProject.name} updated.` : `Project ${savedProject.name} created.`);
    router.refresh();
    onSaved?.({ id: savedProject.id, name: savedProject.name, mode });
    close();
  }

  return (
    <Dialog
      open={open}
      close={safeClose}
      title={isEdit ? 'Edit project' : 'New project'}
      description={
        isEdit
          ? 'Update the project name, status, or description. Changes apply immediately across the whole team.'
          : 'Give it a recognizable name, choose a status, and add a short description if needed. Project names are unique within a team.'
      }
      footer={
        <>
          <button type="button" className="button" onClick={safeClose} disabled={pending}>
            Cancel
          </button>
          <button
            type="submit"
            form="form-project"
            className="button button-primary"
            disabled={pending}
          >
            {pending ? 'Saving...' : isEdit ? 'Save changes' : 'Create project'}
          </button>
        </>
      }
    >
      <form id="form-project" className="form" onSubmit={save} noValidate>
        {formError ? (
          <div className="form-alert error" role="alert">
            <Icon name="alert" size={16} />
            <span>{formError}</span>
          </div>
        ) : null}
        <div className="form-field">
          <label className="form-label" htmlFor="project-name">
            Project name
          </label>
          <input
            id="project-name"
            className="form-input"
            type="text"
            value={name}
            maxLength={160}
            autoFocus
            required
            autoComplete="off"
            aria-invalid={fieldErrors.name ? true : undefined}
            aria-describedby={fieldErrors.name ? 'project-name-error' : undefined}
            onChange={(event) => setName(event.target.value)}
            disabled={pending}
          />
          {fieldErrors.name ? (
            <p className="form-error" id="project-name-error" role="alert">
              {fieldErrors.name}
            </p>
          ) : null}
        </div>
        <div className="form-field">
          <label className="form-label" htmlFor="project-description">
            Description <span className="form-hint">(optional)</span>
          </label>
          <textarea
            id="project-description"
            className="form-input"
            value={description}
            maxLength={4000}
            rows={4}
            aria-invalid={fieldErrors.description ? true : undefined}
            aria-describedby={fieldErrors.description ? 'project-description-error' : undefined}
            onChange={(event) => setDescription(event.target.value)}
            disabled={pending}
          />
          {fieldErrors.description ? (
            <p className="form-error" id="project-description-error" role="alert">
              {fieldErrors.description}
            </p>
          ) : null}
        </div>
        <div className="form-grid-2">
          <div className="form-field">
            <label className="form-label" htmlFor="project-status">
              Project status
            </label>
            <select
              id="project-status"
              className="form-input"
              value={status}
              aria-invalid={fieldErrors.status ? true : undefined}
              aria-describedby={fieldErrors.status ? 'project-status-error' : undefined}
              onChange={(event) => setStatus(event.target.value as ProjectStatus)}
              disabled={pending}
            >
              {PROJECT_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {PROJECT_STATUS_LABELS[value]}
                </option>
              ))}
            </select>
            {fieldErrors.status ? (
              <p className="form-error" id="project-status-error" role="alert">
                {fieldErrors.status}
              </p>
            ) : null}
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="project-division">
              Division <span className="form-hint">(optional)</span>
            </label>
            <select
              id="project-division"
              className="form-input"
              value={divisionId}
              aria-invalid={fieldErrors.divisionId ? true : undefined}
              aria-describedby={fieldErrors.divisionId ? 'project-division-error' : undefined}
              onChange={(event) => setDivisionId(event.target.value)}
              disabled={pending}
            >
              <option value="">Unassigned</option>
              {divisions.map((division) => (
                <option key={division.id} value={division.id}>
                  {division.name}
                </option>
              ))}
            </select>
            {fieldErrors.divisionId ? (
              <p className="form-error" id="project-division-error" role="alert">
                {fieldErrors.divisionId}
              </p>
            ) : null}
          </div>
        </div>
      </form>
    </Dialog>
  );
}
