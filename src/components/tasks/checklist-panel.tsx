'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import {
  CHECKLIST_CONTENT_MAX,
  checklistSummary,
  type ChecklistItemView,
  type ChecklistPayload,
} from '@/domain/checklist';
import { Icon } from '@/components/shell/icons';
import { cn } from '@/components/shell/format';
import { useAnnounce } from '@/components/shell/providers';
import { deleteJson, patchJson, postJson, type ApiResult } from '@/lib/http-client';

interface Props {
  readonly taskId: string;
  readonly initialItems: readonly ChecklistItemView[];
  readonly readOnly: boolean;
}

export function ChecklistPanel({ taskId, initialItems, readOnly }: Props) {
  const announce = useAnnounce();
  const idInput = useId();
  const idError = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<readonly ChecklistItemView[]>(initialItems);
  const [content, setContent] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const summary = checklistSummary(items);
  const busyTotal = busy !== null;
  const percent = summary.total === 0 ? 0 : Math.round((summary.done / summary.total) * 100);

  async function reloadChecklist(): Promise<boolean> {
    try {
      const response = await fetch(`/api/tasks/${taskId}/checklist`, {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) return false;
      const data = (await response.json()) as ChecklistPayload;
      if (!Array.isArray(data.items)) return false;
      setItems(data.items);
      return true;
    } catch {
      return false;
    }
  }

  async function handleFailure(result: Extract<ApiResult<ChecklistPayload>, { ok: false }>): Promise<void> {
    if (result.error.fields?.content) setFieldError(result.error.fields.content);
    if (result.status === 409 && result.error.code === 'PROJECT_ARCHIVED') {
      setFormError(result.error.message ?? 'The project is archived and read-only.');
      return;
    }
    if (result.status === 409 && result.error.code === 'CHECKLIST_CHANGED') {
      const fresh = await reloadChecklist();
      setFormError(
        fresh
          ? (result.error.message ?? 'The checklist has changed. The latest list has been reloaded.')
          : `${result.error.message ?? 'The checklist has changed.'} Reload the page to see the latest data.`,
      );
      return;
    }
    if (result.status === 404) {
      const fresh = await reloadChecklist();
      setFormError(
        fresh
          ? 'The item or task has changed. The latest checklist list has been reloaded.'
          : 'The task or checklist item no longer exists. Reload the page.',
      );
      return;
    }
    setFormError(result.error.message ?? 'Failed to save checklist changes. Try again.');
  }

  async function addItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (readOnly || busyTotal) return;
    setFormError(null);
    setFieldError(null);

    const text = content.trim();
    if (text.length === 0) {
      setFieldError('Checklist item text is required.');
      inputRef.current?.focus();
      return;
    }
    if (text.length > CHECKLIST_CONTENT_MAX) {
      setFieldError(`Checklist item text must be at most ${CHECKLIST_CONTENT_MAX} characters.`);
      inputRef.current?.focus();
      return;
    }

    setBusy('add');
    const result = await postJson<ChecklistPayload>(`/api/tasks/${taskId}/checklist`, {
      content: text,
    });
    setBusy(null);

    if (!result.ok) {
      await handleFailure(result);
      return;
    }

    setItems(result.data.items);
    setContent('');
    announce(
      `Checklist item "${text}" added. ${result.data.summary.done} of ${result.data.summary.total} done.`,
    );
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  async function updateStatus(item: ChecklistItemView, isDone: boolean) {
    if (readOnly || busyTotal) return;
    const previous = items;
    setFormError(null);
    // Optimistic feedback; restored if the request fails.
    setItems(items.map((row) => (row.id === item.id ? { ...row, isDone } : row)));
    setBusy(item.id);
    const result = await patchJson<ChecklistPayload>(
      `/api/tasks/${taskId}/checklist/${item.id}`,
      { isDone },
    );
    setBusy(null);

    if (!result.ok) {
      setItems(previous);
      await handleFailure(result);
      return;
    }

    setItems(result.data.items);
    announce(
      `Item "${item.content}" marked as ${isDone ? 'done' : 'not done'}. ${result.data.summary.done} of ${result.data.summary.total} done.`,
    );
  }

  async function deleteItem(item: ChecklistItemView) {
    if (readOnly || busyTotal) return;
    setFormError(null);
    setBusy(item.id);
    const result = await deleteJson<ChecklistPayload>(`/api/tasks/${taskId}/checklist/${item.id}`);
    setBusy(null);

    if (!result.ok) {
      await handleFailure(result);
      return;
    }

    setItems(result.data.items);
    announce(
      `Checklist item "${item.content}" deleted. The task still exists. ${result.data.summary.done} of ${result.data.summary.total} done.`,
    );
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  async function moveItem(item: ChecklistItemView, direction: -1 | 1) {
    if (readOnly || busyTotal) return;
    const index = items.findIndex((row) => row.id === item.id);
    const destination = index + direction;
    if (index < 0 || destination < 0 || destination >= items.length) return;

    const ids = items.map((row) => row.id);
    const neighbor = ids[destination];
    const now = ids[index];
    if (!neighbor || !now) return;
    ids[index] = neighbor;
    ids[destination] = now;

    setFormError(null);
    setBusy('reorder');
    const result = await postJson<ChecklistPayload>(`/api/tasks/${taskId}/checklist/reorder`, {
      ids,
    });
    setBusy(null);

    if (!result.ok) {
      await handleFailure(result);
      return;
    }

    setItems(result.data.items);
    const newPosition = result.data.items.findIndex((row) => row.id === item.id);
    announce(
      `Item "${item.content}" moved to position ${newPosition + 1} of ${result.data.items.length}.`,
    );
    requestAnimationFrame(() => {
      const action = direction < 0 ? 'up' : 'down';
      const button = document.getElementById(`checklist-${item.id}-${action}`);
      if (button instanceof HTMLButtonElement && !button.disabled) button.focus();
      else if (inputRef.current) inputRef.current.focus();
    });
  }

  return (
    <div className="checklist-client">
      <div className="checklist-header">
        <div className="checklist-title-wrap">
          <h2 id="checklist-title">Checklist</h2>
          <p className="checklist-summary">
            {summary.total === 0
              ? 'No items yet'
              : `${summary.done} of ${summary.total} done`}
          </p>
        </div>
        <span className="badge neutral">
          <Icon name="checkCircle" size={13} />
          Checklist {summary.done}/{summary.total}
        </span>
      </div>

      {summary.total > 0 ? (
        <div
          className="bar checklist-bar"
          role="progressbar"
          aria-label="Checklist progress"
          aria-valuemin={0}
          aria-valuemax={summary.total}
          aria-valuenow={summary.done}
          aria-valuetext={`${summary.done} of ${summary.total} done`}
        >
          <i style={{ width: `${percent}%` }} />
        </div>
      ) : null}

      {readOnly ? (
        <p className="note">Project archived. Checklist is read-only.</p>
      ) : null}

      {formError ? (
        <div className="form-alert error" role="alert">
          <Icon name="alert" size={17} />
          <span>{formError}</span>
        </div>
      ) : null}

      {!readOnly ? (
        <form className="checklist-add" onSubmit={addItem} noValidate>
          <div className="checklist-add-row">
            <label className="sr-only" htmlFor={idInput}>
              New checklist item text
            </label>
            <input
              ref={inputRef}
              id={idInput}
              name="content"
              type="text"
              className="form-input"
              value={content}
              onChange={(event) => {
                setContent(event.target.value);
                if (fieldError) setFieldError(null);
              }}
              placeholder="Type a new checklist item..."
              maxLength={CHECKLIST_CONTENT_MAX}
              autoComplete="off"
              disabled={busyTotal}
              aria-invalid={fieldError ? true : undefined}
              aria-describedby={fieldError ? idError : undefined}
            />
            <button type="submit" className="button button-primary" disabled={busyTotal}>
              <Icon name="plus" size={16} />
              Add item
            </button>
          </div>
          {fieldError ? (
            <p className="form-error" id={idError} role="alert">
              {fieldError}
            </p>
          ) : (
            <p className="form-hint">Required, up to {CHECKLIST_CONTENT_MAX} characters.</p>
          )}
        </form>
      ) : null}

      {items.length === 0 ? (
        <div className="checklist-empty">
          <span className="checklist-empty-icon" aria-hidden="true">
            <Icon name="checkCircle" size={22} />
          </span>
          <div>
            <p>
              <strong>No checklist items yet.</strong>
            </p>
            <p>
              {readOnly
                ? 'This task has no checklist items yet.'
                : 'Write the first item in the field above, then choose "Add item" to start tracking work.'}
            </p>
          </div>
        </div>
      ) : (
        <ol className="checklist-list" aria-label="Checklist items">
          {items.map((item, index) => (
            <li key={item.id} className={cn('checklist-item', item.isDone && 'done')}>
              <label className="checklist-check">
                <input
                  type="checkbox"
                  checked={item.isDone}
                  disabled={readOnly || busyTotal}
                  onChange={(event) => void updateStatus(item, event.target.checked)}
                />
                <span className="checklist-text">{item.content}</span>
              </label>
              {!readOnly ? (
                <div className="checklist-actions">
                  <button
                    type="button"
                    id={`checklist-${item.id}-up`}
                    className="icon-button checklist-icon"
                    aria-label={`Move ${item.content} up`}
                    title="Move up"
                    disabled={busyTotal || index === 0}
                    onClick={() => void moveItem(item, -1)}
                  >
                    <Icon name="arrowUp" size={15} />
                  </button>
                  <button
                    type="button"
                    id={`checklist-${item.id}-down`}
                    className="icon-button checklist-icon"
                    aria-label={`Move ${item.content} down`}
                    title="Move down"
                    disabled={busyTotal || index === items.length - 1}
                    onClick={() => void moveItem(item, 1)}
                  >
                    <Icon name="arrowDown" size={15} />
                  </button>
                  <button
                    type="button"
                    id={`checklist-${item.id}-delete`}
                    className="icon-button checklist-icon checklist-delete"
                    aria-label={`Delete item ${item.content}`}
                    title="Delete item"
                    disabled={busyTotal}
                    onClick={() => void deleteItem(item)}
                  >
                    <Icon name="trash" size={15} />
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
