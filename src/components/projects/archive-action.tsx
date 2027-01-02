'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { postJson } from '@/lib/http-client';
import { Dialog } from '@/components/shell/dialog';
import { Icon } from '@/components/shell/icons';
import { useAnnounce } from '@/components/shell/providers';

interface Props {
  readonly projectId: string;
  readonly projectName: string;
  readonly archived: boolean;
}

/** Archive/restore project action (ADMIN only) with a confirmation dialog. */
export function ArchiveAction({ projectId, projectName, archived }: Props) {
  const router = useRouter();
  const announce = useAnnounce();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (pending) return;
    setPending(true);
    setError(null);
    const url = archived
      ? `/api/projects/${projectId}/restore`
      : `/api/projects/${projectId}/archive`;
    const result = await postJson<{ project: { id: string } }>(url);
    setPending(false);
    if (!result.ok) {
      setError(result.error.message ?? 'Action failed. Try again.');
      return;
    }
    setOpen(false);
    announce(
      archived
        ? `Project "${projectName}" restored to the active list.`
        : `Project "${projectName}" archived.`,
    );
    if (archived) router.refresh();
    else router.push('/projects?archived=1');
  }

  return (
    <>
      <button
        type="button"
        className="button"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        <Icon name={archived ? 'refresh' : 'lock'} size={16} />
        {archived ? 'Restore project' : 'Archive project'}
      </button>

      <Dialog
        open={open}
        close={() => {
          if (!pending) setOpen(false);
        }}
        size="sm"
        title={archived ? 'Restore project?' : 'Archive project?'}
        description={
          archived
            ? `Project "${projectName}" will return to the active projects list and can be edited again by team members.`
            : `Project "${projectName}" will be moved to the archive. Members will no longer see it, and the project becomes read-only until restored.`
        }
        footer={
          <>
            <button
              type="button"
              className="button"
              disabled={pending}
              onClick={() => setOpen(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className={archived ? 'button button-primary' : 'button button-danger'}
              disabled={pending}
              onClick={() => void run()}
            >
              {pending
                ? archived
                  ? 'Restoring...'
                  : 'Archiving...'
                : archived
                  ? 'Restore project'
                  : 'Archive project'}
            </button>
          </>
        }
      >
        {error ? (
          <div className="form-alert error" role="alert">
            <Icon name="alert" size={16} />
            <span>{error}</span>
          </div>
        ) : (
          <p className="form-hint">
            {archived
              ? 'Task data, checklists, and comments remain saved.'
              : 'Task data, checklists, and comments stay saved and intact when restored.'}
          </p>
        )}
      </Dialog>
    </>
  );
}
