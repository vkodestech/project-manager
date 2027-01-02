'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Dialog } from '@/components/shell/dialog';
import { Icon } from '@/components/shell/icons';
import { useAnnounce } from '@/components/shell/providers';
import { validateTaskSelection } from '@/domain/task-file';
import { deleteJson, postFormData } from '@/lib/http-client';
import type { TaskFileSummary } from '@/server/task-files';
import { AttachmentInput } from './attachment-input';

interface Props {
  taskId: string;
  initialFiles: TaskFileSummary[];
  readOnly: boolean;
}

export function AttachmentPanel({ taskId, initialFiles, readOnly }: Props) {
  const router = useRouter();
  const announce = useAnnounce();
  const [files, setFiles] = useState(initialFiles);
  const [selected, setSelected] = useState<File[]>([]);
  const [target, setTarget] = useState<TaskFileSummary | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const base = `/api/tasks/${taskId}/files`;

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (pending || !selected.length || validateTaskSelection(selected, files.length)) return;
    const data = new FormData();
    for (const file of selected) data.append('file', file);
    setPending(true);
    setError('');
    const result = await postFormData<{ files: TaskFileSummary[] }>(base, data);
    setPending(false);
    if (!result.ok) {
      setError(result.error.message ?? 'Failed to upload attachment. Try again.');
      return;
    }
    setFiles([...files, ...result.data.files]);
    form.reset();
    setSelected([]);
    announce(
      `${result.data.files.length} ${result.data.files.length === 1 ? 'attachment' : 'attachments'} uploaded.`,
    );
    router.refresh();
  }

  async function remove() {
    if (pending || !target) return;
    setPending(true);
    const result = await deleteJson(`${base}/${target.id}`);
    setPending(false);
    if (!result.ok) {
      setDeleteError(result.error.message ?? 'Failed to delete attachment. Try again.');
      return;
    }
    setFiles(files.filter((file) => file.id !== target.id));
    setTarget(null);
    announce(`Attachment ${target.filename} deleted.`);
    router.refresh();
  }

  return (
    <section className="card project-files" id="attachments" aria-labelledby="attachments-title">
      <div className="project-files-header">
        <h2 id="attachments-title">Task attachments</h2>
        <span className="badge neutral">
          {files.length} {files.length === 1 ? 'file' : 'files'}
        </span>
      </div>
      {!readOnly && (
        <form className="project-files-upload-footer" onSubmit={upload}>
          <AttachmentInput
            files={selected}
            label="Choose files" count={files.length} disabled={pending} error={error}
            onChange={(selection) => { setSelected(selection); setError(''); }}
          />
          <button type="submit" className="button button-small button-primary"
            disabled={pending || !selected.length || !!validateTaskSelection(selected, files.length)}>
            <Icon name="upload" size={15} />
            {pending && !target ? 'Uploading...' : 'Upload attachments'}
          </button>
        </form>
      )}
      {!files.length ? <p className="project-files-empty">No attachments yet.</p> : (
        <ul className="attachment-list">
          {files.map((file) => {
            const url = `${base}/${file.id}`;
            return (
              <li key={file.id} className="attachment-row">
                {file.mimeType.startsWith('image/') ? (
                  <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`View ${file.filename}`}>
                    <Image className="attachment-mini" src={url} width={48} height={48} unoptimized alt={file.filename} />
                  </a>
                ) : <span className="attachment-mini">PDF</span>}
                <div className="project-file-meta">
                  <p className="project-file-name" title={file.filename}>{file.filename}</p>
                  <p className="project-files-info">{Math.ceil(file.size / 1024).toLocaleString('en-US')} KB</p>
                </div>
                <div className="action-row">
                  <a className="button button-small" href={`${url}?download=1`} aria-label={`Download ${file.filename}`}>
                    Download
                  </a>
                  {!readOnly && (
                    <button className="button button-small button-ghost" type="button" disabled={pending}
                      aria-label={`Delete ${file.filename}`} onClick={() => { setDeleteError(''); setTarget(file); }}>
                      <Icon name="trash" size={14} /> Delete
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Dialog open={!!target} close={() => { if (!pending) setTarget(null); }} title="Delete attachment?" size="sm"
        footer={(
          <>
            <button type="button" className="button" onClick={() => setTarget(null)} disabled={pending}>Cancel</button>
            <button type="button" className="button button-primary" onClick={remove} disabled={pending}>
              {pending ? 'Deleting...' : 'Delete attachment'}
            </button>
          </>
        )}>
        <p className="project-files-selected">Attachment “{target?.filename}” will be permanently deleted from this task.</p>
        {deleteError && <p className="form-error" role="alert">{deleteError}</p>}
      </Dialog>
    </section>
  );
}
