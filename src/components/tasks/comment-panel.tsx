'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import { COMMENT_BODY_MAX, formatCommentTime, sortComments, type CommentView } from '@/domain/comments';
import { Dialog } from '@/components/shell/dialog';
import { Icon } from '@/components/shell/icons';
import { initials } from '@/components/shell/format';
import { useAnnounce } from '@/components/shell/providers';
import { deleteJson, postJson, type ApiResult } from '@/lib/http-client';

interface Props {
  readonly taskId: string;
  readonly initialComments: readonly CommentView[];
  readonly readOnly: boolean;
}

type ApiFailure = Extract<ApiResult<unknown>, { ok: false }>;

export function CommentPanel({ taskId, initialComments, readOnly }: Props) {
  const announce = useAnnounce();
  const idBody = useId();
  const idError = useId();
  const idHint = useId();
  const areaRef = useRef<HTMLTextAreaElement>(null);

  const [comments, setComments] = useState<readonly CommentView[]>(initialComments);
  const [body, setBody] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CommentView | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const busyTotal = busy !== null;

  async function reloadComments(): Promise<boolean> {
    try {
      const response = await fetch(`/api/tasks/${taskId}/comments`, {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) return false;
      const data = (await response.json()) as { comments?: CommentView[] };
      if (!Array.isArray(data.comments)) return false;
      setComments(data.comments);
      return true;
    } catch {
      return false;
    }
  }

  async function handleFormFailure(result: ApiFailure): Promise<void> {
    if (result.error.fields?.body) setFieldError(result.error.fields.body);
    if (result.error.code === 'PROJECT_ARCHIVED') {
      setFormError(result.error.message ?? 'The project is archived and read-only.');
      return;
    }
    if (result.status === 404) {
      const fresh = await reloadComments();
      setFormError(
        fresh
          ? 'The task or comment has changed. The latest comment list has been reloaded.'
          : 'The task no longer exists. Reload the page.',
      );
      return;
    }
    setFormError(result.error.message ?? 'Failed to save comment. Try again.');
  }

  async function addComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (readOnly || busyTotal) return;
    setFormError(null);
    setFieldError(null);

    const text = body.trim();
    if (text.length === 0) {
      setFieldError('Comment text is required.');
      areaRef.current?.focus();
      return;
    }
    if (text.length > COMMENT_BODY_MAX) {
      setFieldError(`Comment text must be at most ${COMMENT_BODY_MAX} characters.`);
      areaRef.current?.focus();
      return;
    }

    setBusy('add');
    const result = await postJson<{ comment: CommentView }>(`/api/tasks/${taskId}/comments`, {
      body: text,
    });
    setBusy(null);

    if (!result.ok) {
      await handleFormFailure(result);
      return;
    }

    const created = result.data?.comment;
    if (!created) {
      setFormError('Failed to save comment. Try again.');
      return;
    }
    setComments((prev) => sortComments([...prev, created]));
    setBody('');
    const total = comments.length + 1;
    announce(`Comment added. There ${total === 1 ? 'is' : 'are'} now ${total} ${total === 1 ? 'comment' : 'comments'}.`);
    requestAnimationFrame(() => areaRef.current?.focus());
  }

  function openDelete(comment: CommentView) {
    setDialogError(null);
    setDeleteTarget(comment);
  }

  function closeDelete() {
    if (busyTotal) return;
    setDeleteTarget(null);
    setDialogError(null);
  }

  async function deleteComment() {
    if (!deleteTarget || busyTotal || readOnly) return;
    const target = deleteTarget;
    setDialogError(null);
    setBusy('delete');
    const result = await deleteJson<{ ok: boolean }>(
      `/api/tasks/${taskId}/comments/${target.id}`,
    );
    setBusy(null);

    if (!result.ok) {
      if (result.status === 404) {
        setDeleteTarget(null);
        const fresh = await reloadComments();
        setFormError(
          fresh
            ? 'The comment was already deleted by another user. The latest list has been reloaded.'
            : 'The comment no longer exists. Reload the page.',
        );
        return;
      }
      setDialogError(result.error.message ?? 'Failed to delete comment. Try again.');
      return;
    }

    setDeleteTarget(null);
    setDialogError(null);
    setComments((prev) => prev.filter((item) => item.id !== target.id));
    announce(`Comment from ${target.author.name} deleted.`);
    requestAnimationFrame(() => areaRef.current?.focus());
  }

  return (
    <div className="comment-client">
      <div className="comment-header">
        <div className="comment-title-wrap">
          <h2 id="comments-title">Comments</h2>
          <p className="comment-summary">
            {comments.length === 0
              ? 'No comments yet'
              : `${comments.length} ${comments.length === 1 ? 'comment' : 'comments'}`}
          </p>
        </div>
      </div>

      {readOnly ? (
        <p className="note">Project archived. Comments are read-only.</p>
      ) : null}

      {formError ? (
        <div className="form-alert error" role="alert">
          <Icon name="alert" size={17} />
          <span>{formError}</span>
        </div>
      ) : null}

      {!readOnly ? (
        <form className="comment-form" onSubmit={addComment} noValidate>
          <label className="form-label" htmlFor={idBody}>
            Write a comment
          </label>
          <textarea
            ref={areaRef}
            id={idBody}
            name="body"
            className="form-input comment-input"
            value={body}
            onChange={(event) => {
              setBody(event.target.value);
              if (fieldError) setFieldError(null);
            }}
            rows={3}
            maxLength={COMMENT_BODY_MAX}
            placeholder="Write a comment for this task..."
            disabled={busyTotal}
            aria-invalid={fieldError ? true : undefined}
            aria-describedby={fieldError ? idError : idHint}
          />
          <div className="comment-form-footer">
            {fieldError ? (
              <p className="form-error" id={idError} role="alert">
                {fieldError}
              </p>
            ) : (
              <p className="form-hint" id={idHint}>
                Required, up to {COMMENT_BODY_MAX} characters ({body.length}/{COMMENT_BODY_MAX}).
              </p>
            )}
            <button type="submit" className="button button-primary" disabled={busyTotal}>
              <Icon name="plus" size={16} />
              {busy === 'add' ? 'Sending...' : 'Send comment'}
            </button>
          </div>
        </form>
      ) : null}

      {comments.length === 0 ? (
        <div className="comment-empty">
          <span className="comment-empty-icon" aria-hidden="true">
            <Icon name="info" size={22} />
          </span>
          <div>
            <p>
              <strong>No comments yet.</strong>
            </p>
            <p>
              {readOnly
                ? 'This task has no comments yet.'
                : 'Write the first comment in the field above to discuss this task.'}
            </p>
          </div>
        </div>
      ) : (
        <ol className="comment-list" aria-label="Comment list">
          {comments.map((comment) => (
            <li key={comment.id} className="comment-item">
              <span className="comment-avatar" aria-hidden="true">
                {initials(comment.author.name)}
              </span>
              <div className="comment-content">
                <div className="comment-meta">
                  <span className="comment-author">{comment.author.name}</span>
                  <time className="comment-time" dateTime={comment.createdAt}>
                    {formatCommentTime(comment.createdAt)}
                  </time>
                </div>
                <p className="comment-text">{comment.body}</p>
              </div>
              {!readOnly && comment.canDelete ? (
                <button
                  type="button"
                  className="icon-button comment-delete"
                  aria-label={`Delete comment from ${comment.author.name}: ${comment.body.slice(0, 40)}`}
                  title="Delete comment"
                  disabled={busyTotal}
                  onClick={() => openDelete(comment)}
                >
                  <Icon name="trash" size={15} />
                </button>
              ) : null}
            </li>
          ))}
        </ol>
      )}

      <Dialog
        open={deleteTarget !== null}
        close={closeDelete}
        size="sm"
        title="Delete comment?"
        description={
          deleteTarget ? (
            <>
              Comment from <strong>{deleteTarget.author.name}</strong> will be permanently deleted.
            </>
          ) : undefined
        }
        footer={
          <>
            <button type="button" className="button" disabled={busyTotal} onClick={closeDelete}>
              Cancel
            </button>
            <button
              type="button"
              className="button button-danger"
              disabled={busyTotal}
              onClick={() => void deleteComment()}
            >
              {busy === 'delete' ? 'Deleting...' : 'Delete comment'}
            </button>
          </>
        }
      >
        <div className="form">
          {dialogError ? (
            <div className="form-alert error" role="alert">
              <Icon name="alert" size={16} />
              <span>{dialogError}</span>
            </div>
          ) : null}
          {deleteTarget ? <blockquote className="comment-quote">{deleteTarget.body}</blockquote> : null}
          <p className="form-hint">Comments cannot be edited or recovered.</p>
        </div>
      </Dialog>
    </div>
  );
}
