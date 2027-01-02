'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { postJson } from '@/lib/http-client';
import {
  PROJECT_STATUSES,
  PROJECT_STATUS_LABELS,
  type ProjectStatus,
} from '@/domain/projects';
import {
  ProjectForm,
  type ProjectDivisionOption,
} from '@/components/projects/project-form';
import { ProjectStatus as ProjectStatusBadge } from '@/components/projects/project-status';
import { Dialog } from '@/components/shell/dialog';
import { Icon } from '@/components/shell/icons';
import { useAnnounce } from '@/components/shell/providers';
import { SelectMenu, type SelectMenuOption } from '@/components/shell/select-menu';

const STATUS_FILTER_OPTIONS: readonly SelectMenuOption[] = [
  { value: '', label: 'All statuses' },
  ...PROJECT_STATUSES.map((value) => ({
    value,
    label: PROJECT_STATUS_LABELS[value],
  })),
];

export interface ProjectItem {
  readonly id: string;
  readonly name: string;
  readonly division: { readonly id: string; readonly name: string } | null;
  readonly description: string | null;
  readonly status: ProjectStatus;
  readonly archivedAt: string | null;
  readonly taskTotal: number;
  readonly taskDone: number;
  readonly progress: { readonly percent: number | null; readonly label: string };
}

interface Props {
  readonly projects: readonly ProjectItem[];
  readonly role: 'ADMIN' | 'MEMBER';
  readonly archived: boolean;
  readonly teamName: string;
  readonly statusFilter?: ProjectStatus | '';
  readonly divisionFilter?: string;
  readonly divisions: readonly ProjectDivisionOption[];
}

export function ProjectList({
  projects: initialProjects,
  role,
  archived,
  teamName,
  statusFilter = '',
  divisionFilter = '',
  divisions,
}: Props) {
  const router = useRouter();
  const announce = useAnnounce();
  const projects = initialProjects;
  const [formMode, setFormMode] = useState<'create' | 'edit' | null>(null);
  const [editTarget, setEditTarget] = useState<ProjectItem | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<ProjectItem | null>(null);
  const [pendingArchive, setPendingArchive] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const admin = role === 'ADMIN';

  function openCreate() {
    setEditTarget(null);
    setFormMode('create');
  }

  function openEdit(project: ProjectItem) {
    setEditTarget(project);
    setFormMode('edit');
  }

  function closeForm() {
    setFormMode(null);
  }

  async function archive() {
    const project = confirmTarget;
    if (!project || pendingArchive) return;
    setPendingArchive(true);
    setActionError(null);
    const result = await postJson<{ project: { id: string } }>(
      `/api/projects/${project.id}/archive`,
      {},
    );
    setPendingArchive(false);
    if (!result.ok) {
      setActionError(result.error.message ?? 'Failed to archive project. Try again.');
      return;
    }
    setConfirmTarget(null);
    announce(`Project ${project.name} archived.`);
    triggerRef.current?.focus();
    router.refresh();
  }

  async function restore(project: ProjectItem) {
    if (pendingArchive) return;
    setPendingArchive(true);
    setActionError(null);
    const result = await postJson<{ project: { id: string } }>(
      `/api/projects/${project.id}/restore`,
      {},
    );
    setPendingArchive(false);
    if (!result.ok) {
      setActionError(result.error.message ?? 'Failed to restore project. Try again.');
      return;
    }
    announce(`Project ${project.name} restored to the active list.`);
    router.refresh();
  }

  return (
    <>
      <header className="page-header">
        <div className="page-title">
          <p className="eyebrow">{teamName}</p>
          <h1>Projects</h1>
        </div>
        <div className="page-actions">
          <Link href="/board" className="button">
            <Icon name="board" size={16} />
            Open Board
          </Link>
          {admin && !archived ? (
            <button type="button" className="button button-primary" onClick={openCreate}>
              <Icon name="plus" size={16} />
              New project
            </button>
          ) : null}
        </div>
      </header>

      <div className="project-filter">
        {admin ? (
          <nav className="seg" aria-label="Project filter">
            <Link href="/projects" aria-current={!archived ? 'page' : undefined}>Active</Link>
            <Link href="/projects?archived=1" aria-current={archived ? 'page' : undefined}>Archived</Link>
          </nav>
        ) : null}
        <form method="get" action="/projects" className="project-select project-filter-form">
          {archived ? <input type="hidden" name="archived" value="1" /> : null}
          <label id="filter-status-label" htmlFor="filter-status">Status</label>
          <SelectMenu
            key={`status:${statusFilter}`}
            id="filter-status"
            name="status"
            defaultValue={statusFilter}
            labelledBy="filter-status-label"
            options={STATUS_FILTER_OPTIONS}
          />
          {divisions.length > 0 ? (
            <>
              <label id="filter-division-label" htmlFor="filter-division">Division</label>
              <SelectMenu
                key={`division:${divisionFilter}`}
                id="filter-division"
                name="divisionId"
                defaultValue={divisionFilter}
                labelledBy="filter-division-label"
                options={[
                  { value: '', label: 'All divisions' },
                  ...divisions.map((division) => ({
                    value: division.id,
                    label: division.name,
                  })),
                ]}
              />
            </>
          ) : null}
          <button type="submit" className="button button-small">
            Filter
          </button>
        </form>
        <p className="board-info" aria-live="polite">
          {projects.length} {projects.length === 1 ? 'project' : 'projects'}{' '}
          {archived ? 'in the archive' : 'active'}
          {statusFilter ? ` · status ${PROJECT_STATUS_LABELS[statusFilter]}` : ''}
          {divisionFilter
            ? ` · division ${divisions.find((division) => division.id === divisionFilter)?.name ?? ''}`
            : ''}
        </p>
      </div>

      {actionError ? (
        <div className="form-alert error" role="alert">
          <Icon name="alert" size={16} />
          <span>{actionError}</span>
        </div>
      ) : null}

      {projects.length === 0 ? (
        <div className="card">
          <div className="empty">
            <span className="empty-icon" aria-hidden="true">
              <Icon name="project" size={24} />
            </span>
            {archived ? (
              <>
                <h2>The archive is still empty</h2>
                <p>Archived projects will appear here and can be restored by an admin.</p>
              </>
            ) : statusFilter ? (
              <>
                <h2>No projects with this status</h2>
                <p>
                  There are no projects with status {PROJECT_STATUS_LABELS[statusFilter]} yet. Change
                  the status filter or show all projects.
                </p>
                <Link href="/projects" className="button">
                  Show all projects
                </Link>
              </>
            ) : divisionFilter ? (
              <>
                <h2>No projects in this division</h2>
                <p>
                  There are no projects assigned to this division yet. Change the division filter or
                  show all projects.
                </p>
                <Link href="/projects" className="button">
                  Show all projects
                </Link>
              </>
            ) : (
              <>
                <h2>No projects yet</h2>
                <p>
                  {admin
                    ? 'Create the first project to start tracking tasks on your team Board.'
                    : 'The team admin has not created any projects yet. Projects will appear here once created.'}
                </p>
              </>
            )}
          </div>
        </div>
      ) : (
        <ul className="project-grid">
          {projects.map((project) => (
            <li key={project.id} className="card project-card">
              <div className="project-header">
                <h2 className="project-title">
                  <Link href={`/projects/${project.id}`}>{project.name}</Link>
                </h2>
                <div className="project-badge">
                  <ProjectStatusBadge status={project.status} />
                  {project.archivedAt ? (
                    <span className="badge neutral">
                      <Icon name="lock" size={13} />
                      Archived
                    </span>
                  ) : null}
                </div>
              </div>
              {project.division ? (
                <p className="note">
                  <span className="badge outline">
                    <Icon name="division" size={13} />
                    {project.division.name}
                  </span>
                </p>
              ) : null}
              {project.description ? <p className="project-description">{project.description}</p> : null}

              <div className="project-progress">
                <div className="progress-row">
                  {project.taskTotal > 0 ? (
                    <span>
                      {project.taskDone} of {project.taskTotal} tasks done
                    </span>
                  ) : null}
                  <strong>{project.progress.label}</strong>
                </div>
                <div className="bar" aria-hidden="true">
                  <i style={{ width: `${project.progress.percent ?? 0}%` }} />
                </div>
              </div>

              <div className="project-actions">
                <Link href={`/projects/${project.id}`} className="button button-small">
                  <Icon name="board" size={15} />
                  Open Board
                </Link>
                {admin && !project.archivedAt ? (
                  <>
                    <button
                      type="button"
                      className="button button-small"
                      onClick={() => openEdit(project)}
                    >
                      <Icon name="edit" size={15} />
                      Edit
                    </button>
                    <button
                      type="button"
                      className="button button-small button-ghost"
                      onClick={(event) => {
                        triggerRef.current = event.currentTarget;
                        setActionError(null);
                        setConfirmTarget(project);
                      }}
                    >
                      <Icon name="lock" size={15} />
                      Archive
                    </button>
                  </>
                ) : null}
                {admin && project.archivedAt ? (
                  <button
                    type="button"
                    className="button button-small"
                    disabled={pendingArchive}
                    onClick={() => void restore(project)}
                  >
                    <Icon name="refresh" size={15} />
                    Restore
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      <ProjectForm
        open={formMode !== null}
        mode={formMode ?? 'create'}
        project={
          editTarget
            ? {
                id: editTarget.id,
                name: editTarget.name,
                description: editTarget.description,
                status: editTarget.status,
                divisionId: editTarget.division?.id ?? null,
              }
            : null
        }
        divisions={divisions}
        close={closeForm}
        onSaved={() => setEditTarget(null)}
      />

      <Dialog
        open={confirmTarget !== null}
        close={() => {
          if (!pendingArchive) setConfirmTarget(null);
        }}
        title="Archive project?"
        description={
          confirmTarget
            ? `Project "${confirmTarget.name}" will be moved to the archive and hidden from members' active list. Task data remains saved.`
            : undefined
        }
        size="sm"
        footer={
          <>
            <button
              type="button"
              className="button"
              disabled={pendingArchive}
              onClick={() => {
                setConfirmTarget(null);
                triggerRef.current?.focus();
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              className="button button-primary"
              disabled={pendingArchive}
              onClick={() => void archive()}
            >
              {pendingArchive ? 'Archiving...' : 'Archive project'}
            </button>
          </>
        }
      >
        <p className="form-hint">
          Archived projects become read-only. Admins can still view them in the Archived filter and
          restore them at any time.
        </p>
      </Dialog>
    </>
  );
}
