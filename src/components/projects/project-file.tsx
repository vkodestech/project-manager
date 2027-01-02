'use client';

import { useRouter } from 'next/navigation';
import { useId, useRef, useState, type ChangeEvent } from 'react';
import {
  PROJECT_FILE_EMPTY_MESSAGE,
  PROJECT_FILE_HINT,
  PROJECT_FILE_MAX_BYTES,
  PROJECT_FILE_MIME_TYPES,
  PROJECT_FILE_TOO_LARGE_MESSAGE,
  PROJECT_FILE_UNSUPPORTED_MESSAGE,
} from '@/domain/project-file';
import { deleteJson, postFormData } from '@/lib/http-client';
import { Dialog } from '@/components/shell/dialog';
import { Icon } from '@/components/shell/icons';
import { useAnnounce } from '@/components/shell/providers';

export interface ProjectFileItem {
  readonly id: string;
  readonly filename: string;
  readonly mimeType: string;
  readonly size: number;
  readonly createdAt: string;
}

interface Props {
  readonly projectId: string;
  readonly initialFiles: readonly ProjectFileItem[];
  readonly readOnly: boolean;
}

function isAllowedMime(value: string): boolean {
  return (PROJECT_FILE_MIME_TYPES as readonly string[]).includes(value);
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toLocaleString('en-US', { maximumFractionDigits: 1 })} KB`;
  }
  return `${(bytes / (1024 * 1024)).toLocaleString('en-US', { maximumFractionDigits: 1 })} MB`;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/** Project image files section on the details page: upload, view, download, delete. */
export function ProjectFiles({ projectId, initialFiles, readOnly }: Props) {
  const router = useRouter();
  const announce = useAnnounce();
  const headingId = useId();
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [files, setFiles] = useState<readonly ProjectFileItem[]>(initialFiles);
  const [selected, setSelected] = useState<File[]>([]);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingUpload, setPendingUpload] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectFileItem | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);

  function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const list = Array.from(event.target.files ?? []);
    setFormError(null);
    setFieldError(null);
    if (list.length === 0) {
      setSelected([]);
      return;
    }

    const valid: File[] = [];
    let errorMessage: string | null = null;
    for (const file of list) {
      if (file.size === 0) {
        errorMessage ??= `${file.name}: ${PROJECT_FILE_EMPTY_MESSAGE}`;
      } else if (file.size > PROJECT_FILE_MAX_BYTES) {
        errorMessage ??= `${file.name}: ${PROJECT_FILE_TOO_LARGE_MESSAGE}`;
      } else if (file.type && !isAllowedMime(file.type)) {
        errorMessage ??= `${file.name}: ${PROJECT_FILE_UNSUPPORTED_MESSAGE}`;
      } else {
        valid.push(file);
      }
    }
    setSelected(valid);
    if (errorMessage) setFieldError(errorMessage);
  }

  async function upload() {
    if (pendingUpload) return;
    if (selected.length === 0) {
      setFieldError('Select at least one image to upload.');
      return;
    }
    setPendingUpload(true);
    setFormError(null);
    setFieldError(null);

    const uploaded: ProjectFileItem[] = [];
    const failed: File[] = [];
    const failureMessage: string[] = [];
    for (const file of selected) {
      const formData = new FormData();
      formData.append('file', file, file.name);
      const result = await postFormData<{ file: ProjectFileItem }>(
        `/api/projects/${projectId}/files`,
        formData,
      );
      if (result.ok && result.data.file) {
        uploaded.push(result.data.file);
      } else {
        failed.push(file);
        const reason = result.ok
          ? 'Failed to upload file. Try again.'
          : result.error.fields?.file ?? result.error.message ?? 'Failed to upload file. Try again.';
        failureMessage.push(`${file.name}: ${reason}`);
      }
    }

    setPendingUpload(false);
    if (uploaded.length > 0) {
      setFiles((prev) => [...prev, ...uploaded]);
      announce(
        `${uploaded.length} ${uploaded.length === 1 ? 'project image' : 'project images'} uploaded.`,
      );
      router.refresh();
    }
    setSelected(failed);
    if (failed.length === 0 && inputRef.current) inputRef.current.value = '';
    if (failureMessage.length > 0) setFormError(failureMessage.join(' '));
  }

  function openDelete(file: ProjectFileItem) {
    setDialogError(null);
    setDeleteTarget(file);
  }

  function closeDelete() {
    if (pendingDelete) return;
    setDeleteTarget(null);
    setDialogError(null);
  }

  async function confirmDelete() {
    const file = deleteTarget;
    if (!file || pendingDelete) return;
    setPendingDelete(true);
    setDialogError(null);
    const result = await deleteJson<{ ok: boolean }>(
      `/api/projects/${projectId}/files/${file.id}`,
    );
    setPendingDelete(false);
    if (!result.ok) {
      setDialogError(result.error.message ?? 'Failed to delete project file. Try again.');
      return;
    }
    setFiles((prev) => prev.filter((item) => item.id !== file.id));
    setDeleteTarget(null);
    announce(`File ${file.filename} deleted.`);
    router.refresh();
  }

  return (
    <section className="card project-files" aria-labelledby={headingId}>
      <div className="project-files-header">
        <div>
          <h2 id={headingId}>Project files</h2>
          <p className="page-sub">Images attached to this project.</p>
        </div>
        <span className="badge neutral">
          {files.length} {files.length === 1 ? 'file' : 'files'}
        </span>
      </div>

      {readOnly ? (
        <p className="form-hint">
          The project is archived and read-only. Project files can still be viewed and downloaded.
        </p>
      ) : (
        <div className="project-files-upload">
          <label className="form-label" htmlFor={inputId}>
            Upload project images
          </label>
          <input
            ref={inputRef}
            id={inputId}
            className="form-input project-files-input"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            aria-invalid={fieldError ? true : undefined}
            aria-describedby={fieldError ? `${hintId} ${errorId}` : hintId}
            onChange={selectFile}
            disabled={pendingUpload}
          />
          <p className="form-hint" id={hintId}>
            {PROJECT_FILE_HINT} You can select multiple images at once.
          </p>
          {fieldError ? (
            <p className="form-error" id={errorId} role="alert">
              {fieldError}
            </p>
          ) : null}
          <div className="project-files-upload-footer">
            <span className="project-files-selected">
              {selected.length === 0
                ? 'No images selected yet.'
                : `${selected.length} ${selected.length === 1 ? 'image' : 'images'} selected: ${selected.map((file) => file.name).join(', ')}`}
            </span>
            <button
              type="button"
              className="button button-small button-primary"
              onClick={() => void upload()}
              disabled={pendingUpload || selected.length === 0}
            >
              <Icon name="upload" size={15} />
              {pendingUpload ? 'Uploading...' : 'Upload images'}
            </button>
          </div>
        </div>
      )}

      {formError ? (
        <div className="form-alert error" role="alert">
          <Icon name="alert" size={16} />
          <span>{formError}</span>
        </div>
      ) : null}

      {files.length === 0 ? (
        <p className="project-files-empty">No project files yet.</p>
      ) : (
        <ul className="project-files-grid">
          {files.map((file) => {
            const url = `/api/projects/${projectId}/files/${file.id}`;
            return (
              <li key={file.id} className="project-file-item">
                <div className="project-file-meta">
                  <p className="project-file-name" title={file.filename}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`View ${file.filename} in a new tab`}
                    >
                      {file.filename}
                    </a>
                  </p>
                  <p className="project-files-info">
                    {formatSize(file.size)} · {formatDate(file.createdAt)}
                  </p>
                </div>
                <div className="project-files-actions">
                  <a href={`${url}?download=1`} className="button button-small">
                    Download
                  </a>
                  {!readOnly ? (
                    <button
                      type="button"
                      className="button button-small button-ghost"
                      onClick={() => openDelete(file)}
                      disabled={pendingDelete}
                    >
                      <Icon name="trash" size={14} />
                      Delete
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog
        open={deleteTarget !== null}
        close={closeDelete}
        title="Delete project file?"
        description={
          deleteTarget
            ? `File "${deleteTarget.filename}" will be deleted from this project and cannot be recovered.`
            : undefined
        }
        size="sm"
        footer={
          <>
            <button type="button" className="button" onClick={closeDelete} disabled={pendingDelete}>
              Cancel
            </button>
            <button
              type="button"
              className="button button-primary"
              onClick={() => void confirmDelete()}
              disabled={pendingDelete}
            >
              {pendingDelete ? 'Deleting...' : 'Delete file'}
            </button>
          </>
        }
      >
        {dialogError ? (
          <div className="form-alert error" role="alert">
            <Icon name="alert" size={16} />
            <span>{dialogError}</span>
          </div>
        ) : null}
        <p className="form-hint">All team members can upload and delete project files.</p>
      </Dialog>
    </section>
  );
}
