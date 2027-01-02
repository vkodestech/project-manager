'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { deleteJson, patchJson, postJson } from '@/lib/http-client';
import { AttachmentInput } from '@/components/tasks/attachment-input';
import { validateTaskSelection } from '@/domain/task-file';
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_LABELS,
  TASK_STATUSES,
  TASK_STATUS_LABELS,
  formatDateOnly,
  type TaskDelayInfo,
  type TaskPriority,
  type TaskStatus,
} from '@/domain/tasks';
import { Dialog } from '@/components/shell/dialog';
import { Icon } from '@/components/shell/icons';
import { SelectMenu, type SelectMenuOption } from '@/components/shell/select-menu';
import { cn, initials } from '@/components/shell/format';
import { useAnnounce } from '@/components/shell/providers';

export interface BoardTaskView {
  readonly id: string;
  readonly title: string;
  readonly description: string | null;
  readonly status: TaskStatus;
  readonly priority: TaskPriority;
  readonly assignee: { readonly id: string; readonly name: string } | null;
  readonly dueDate: string | null;
  readonly deadline: string | null;
  readonly completedAt: string | null;
  readonly delay: TaskDelayInfo;
  readonly position: number;
  readonly version: number;
  readonly fileCount: number;
  readonly checklist: { readonly total: number; readonly done: number };
}

export interface MemberSummary {
  readonly userId: string;
  readonly name: string;
  readonly role: 'ADMIN' | 'MEMBER';
}

interface Props {
  readonly project: {
    readonly id: string;
    readonly name: string;
    readonly archivedAt: string | null;
  };
  readonly initialTasks: readonly BoardTaskView[];
  readonly members: readonly MemberSummary[];
  readonly readOnly: boolean;
}

const PRIORITY_CLASSES: Record<TaskPriority, string> = {
  LOW: 'priority-low',
  MEDIUM: 'priority-medium',
  HIGH: 'priority-high',
  URGENT: 'priority-urgent',
};

const COLUMN_ORDER: readonly TaskStatus[] = TASK_STATUSES;
const MOVE_OPTIONS: readonly SelectMenuOption[] = COLUMN_ORDER.map((status) => ({
  value: status,
  label: TASK_STATUS_LABELS[status],
}));

type Focus = { readonly id: string; readonly action: string };

type FormState =
  | { readonly mode: 'create'; readonly status: TaskStatus }
  | { readonly mode: 'edit'; readonly task: BoardTaskView };

interface FormValues {
  readonly title: string;
  readonly description: string;
  readonly priority: TaskPriority;
  readonly assigneeId: string;
  readonly dueDate: string;
  readonly deadline: string;
}

function toneFrom(id: string): number {
  let count = 0;
  for (let i = 0; i < id.length; i += 1) count = (count + id.charCodeAt(i)) % 6;
  return count;
}

export function BoardClient({ project, initialTasks, members, readOnly }: Props) {
  const router = useRouter();
  const announce = useAnnounce();
  const [tasks, setTasks] = useState<readonly BoardTaskView[]>(initialTasks);
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [boardError, setBoardError] = useState<string | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [attachments, setAttachments] = useState<File[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<BoardTaskView | null>(null);
  const [value, setValue] = useState<FormValues>({
    title: '',
    description: '',
    priority: 'MEDIUM',
    assigneeId: '',
    dueDate: '',
    deadline: '',
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [focus, setFocus] = useState<Focus | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!focus) return;
    const primary = document.getElementById(`task-${focus.id}`);
    const specific = document.getElementById(`task-${focus.id}-${focus.action}`);
    let target: HTMLElement | null = null;
    if (specific instanceof HTMLElement && !(specific instanceof HTMLButtonElement && specific.disabled)) {
      target = specific;
    }
    if (!target) target = primary instanceof HTMLElement ? primary : null;
    target?.focus();
    const frame = requestAnimationFrame(() => setFocus(null));
    return () => cancelAnimationFrame(frame);
  }, [focus, tasks]);

  const fetchTasks = useCallback(async (): Promise<BoardTaskView[] | null> => {
    try {
      const response = await fetch(`/api/projects/${project.id}/tasks`, {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) return null;
      const data = (await response.json()) as { tasks?: BoardTaskView[] };
      if (!Array.isArray(data.tasks)) return null;
      setTasks(data.tasks);
      return data.tasks;
    } catch {
      return null;
    }
  }, [project.id]);

  function markBusy(id: string, active: boolean) {
    setBusy((prev) => {
      const next = new Set(prev);
      if (active) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function handleConflict(message: string) {
    const fresh = await fetchTasks();
    if (fresh) {
      setBoardError(
        `${message} Board refreshed with the latest data (${fresh.length} tasks).`,
      );
      announce('Board refreshed because another user made changes.');
    } else {
      setBoardError(`${message} Reload the page to see the latest data.`);
    }
    router.refresh();
  }

  async function move(
    task: BoardTaskView,
    targetStatus: TaskStatus,
    targetIndex: number,
    action: string,
  ) {
    if (readOnly || busy.has(task.id)) return;
    setBoardError(null);
    markBusy(task.id, true);
    const result = await postJson<{ task: BoardTaskView }>(`/api/tasks/${task.id}/move`, {
      status: targetStatus,
      position: targetIndex,
      version: task.version,
    });
    markBusy(task.id, false);

    if (!result.ok) {
      if (result.status === 409 && result.error.code === 'VERSION_CONFLICT') {
        await handleConflict(
          result.error.message ?? 'Board was already updated by another user.',
        );
        return;
      }
      if (result.status === 409 && result.error.code === 'PROJECT_ARCHIVED') {
        setBoardError(result.error.message ?? 'The project is archived and read-only.');
        router.refresh();
        return;
      }
      setBoardError(result.error.message ?? 'Failed to move task. Try again.');
      return;
    }

    const fresh = await fetchTasks();
    const moveTo = result.data.task;
    const columnCount = fresh
      ? fresh.filter((item) => item.status === moveTo.status).length
      : moveTo.position + 1;
    setFocus({ id: task.id, action });
    announce(
      `Task "${task.title}" moved to the ${TASK_STATUS_LABELS[moveTo.status]} column, position ${moveTo.position + 1} of ${columnCount}.`,
    );
    router.refresh();
  }

  function openAdd(status: TaskStatus) {
    setAttachments([]);
    setFormError(null);
    setFieldErrors({});
    setValue({
      title: '',
      description: '',
      priority: 'MEDIUM',
      assigneeId: '',
      dueDate: '',
      deadline: '',
    });
    setForm({ mode: 'create', status });
    requestAnimationFrame(() => titleRef.current?.focus());
  }

  function openEdit(task: BoardTaskView) {
    setAttachments([]);
    setFormError(null);
    setFieldErrors({});
    setValue({
      title: task.title,
      description: task.description ?? '',
      priority: task.priority,
      assigneeId: task.assignee?.id ?? '',
      dueDate: task.dueDate ?? '',
      deadline: task.deadline ?? '',
    });
    setForm({ mode: 'edit', task });
    requestAnimationFrame(() => titleRef.current?.focus());
  }

  async function saveTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form || saving) return;
    const count = form.mode === 'edit' ? form.task.fileCount : 0;
    if (validateTaskSelection(attachments, count)) return;
    setSaving(true);
    setFormError(null);
    setFieldErrors({});

    const body = {
      ...(form.mode === 'create' ? { status: form.status } : {}),
      title: value.title,
      description: value.description.trim().length > 0 ? value.description : null,
      priority: value.priority,
      assigneeId: value.assigneeId.length > 0 ? value.assigneeId : null,
      dueDate: value.dueDate.length > 0 ? value.dueDate : null,
      deadline: value.deadline.length > 0 ? value.deadline : null,
    };

    const multipart = new FormData();
    multipart.set('task', JSON.stringify(body));
    for (const file of attachments) multipart.append('file', file);
    const payload = attachments.length ? multipart : body;
    const result =
      form.mode === 'create'
        ? await postJson<{ task: BoardTaskView }>(`/api/projects/${project.id}/tasks`, payload)
        : await patchJson<{ task: BoardTaskView }>(`/api/tasks/${form.task.id}`, payload);

    setSaving(false);

    if (!result.ok) {
      if (result.error.fields?.file) {
        setFieldErrors(result.error.fields);
        return;
      }
      if (result.status === 422 && result.error.fields) {
        setFieldErrors(result.error.fields);
        setFormError(result.error.message ?? 'Check your task input.');
        return;
      }
      if (result.status === 409 && result.error.code === 'PROJECT_ARCHIVED') {
        setFormError(result.error.message ?? 'The project is archived and read-only.');
        return;
      }
      if (result.status === 404) {
        setFormError('The task no longer exists. The Board will be refreshed.');
        await handleConflict('Board data changed.');
        setForm(null);
        return;
      }
      setFormError(result.error.message ?? 'Failed to save task. Try again.');
      return;
    }

    const save = result.data.task;
    const mode = form.mode;
    const title = save.title;
    const targetStatus = save.status;
    setForm(null);

    const fresh = await fetchTasks();
    setBoardError(null);
    if (mode === 'create') {
      // Focus back to the add button in the destination column so keyboard flow stays close.
      const addId = `add-${targetStatus}`;
      requestAnimationFrame(() => {
        document.getElementById(addId)?.focus();
      });
    } else {
      setFocus({ id: save.id, action: 'card' });
    }
    const columnCount = fresh
      ? fresh.filter((item) => item.status === targetStatus).length
      : undefined;
    announce(
      mode === 'create'
        ? `Task "${title}" added to the ${TASK_STATUS_LABELS[targetStatus]} column${columnCount !== undefined ? `, ${columnCount} tasks total in this column` : ''}.`
        : `Task "${title}" updated.`,
    );
    router.refresh();
  }

  async function deleteTask() {
    if (!deleteTarget || saving) return;
    const target = deleteTarget;
    setSaving(true);
    setDeleteError(null);
    const result = await deleteJson<{ ok: boolean; id: string }>(`/api/tasks/${target.id}`);
    setSaving(false);
    if (!result.ok) {
      if (result.status === 409 && result.error.code === 'PROJECT_ARCHIVED') {
        setDeleteError(result.error.message ?? 'The project is archived and read-only.');
        return;
      }
      if (result.status === 404) {
        setDeleteTarget(null);
        await handleConflict('The task was already deleted by another user.');
        return;
      }
      setDeleteError(result.error.message ?? 'Failed to delete task. Try again.');
      return;
    }
    setDeleteTarget(null);
    const fresh = await fetchTasks();
    requestAnimationFrame(() => {
      const button = document.getElementById(`add-${target.status}`);
      if (button instanceof HTMLElement && !(button instanceof HTMLButtonElement && button.disabled)) {
        button.focus();
      } else {
        document.getElementById('content')?.focus();
      }
    });
    announce(
      `Task "${target.title}" and its checklist, comments, and attachments deleted. Project progress recalculated${fresh ? `, ${fresh.length} tasks remaining` : ''}.`,
    );
    router.refresh();
  }

  function columnFrom(status: TaskStatus): BoardTaskView[] {
    return tasks
      .filter((t) => t.status === status)
      .sort((a, b) => (a.position !== b.position ? a.position - b.position : a.id < b.id ? -1 : 1));
  }

  function keyboardMove(task: BoardTaskView, status: TaskStatus, index: number) {
    const columnIndex = COLUMN_ORDER.indexOf(status);
    if (columnIndex < 0) return;
    const content = columnFrom(status);
    const currentPosition = content.findIndex((t) => t.id === task.id);

    if (index === Number.NEGATIVE_INFINITY) {
      // ArrowLeft: move to the end of the previous column.
      if (columnIndex === 0) return;
      const destination = COLUMN_ORDER[columnIndex - 1];
      if (destination) void move(task, destination, 99_999, 'card');
    } else if (index === Number.POSITIVE_INFINITY) {
      if (columnIndex === COLUMN_ORDER.length - 1) return;
      const destination = COLUMN_ORDER[columnIndex + 1];
      if (destination) void move(task, destination, 99_999, 'card');
    } else if (index < 0) {
      if (currentPosition <= 0) return;
      void move(task, status, currentPosition - 1, 'card');
    } else if (index > 0) {
      if (currentPosition >= content.length - 1) return;
      void move(task, status, currentPosition + 1, 'card');
    }
  }

  function onCardKeyDown(event: KeyboardEvent<HTMLElement>, task: BoardTaskView) {
    if (event.target !== event.currentTarget) return;
    if (readOnly || busy.has(task.id)) return;
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      keyboardMove(task, task.status, -1);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      keyboardMove(task, task.status, 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      keyboardMove(task, task.status, Number.NEGATIVE_INFINITY);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      keyboardMove(task, task.status, Number.POSITIVE_INFINITY);
    }
  }

  const total = tasks.length;

  return (
    <div className="board-wrapper">
      {readOnly ? (
        <div className="note-banner" role="note">
          <Icon name="lock" size={17} />
          <p>
            <strong>This project is archived.</strong> Board is read-only. Restore the project from
            the Projects page to edit tasks again.
          </p>
        </div>
      ) : null}

      {boardError ? (
        <div className="form-alert error" role="alert">
          <Icon name="alert" size={17} />
          <span>{boardError}</span>
        </div>
      ) : null}

      <div className="board-header">
        <p className="board-info" aria-live="polite">
          {total} {total === 1 ? 'task' : 'tasks'}{readOnly ? ' · Read only' : (
            <span className="board-hint"> · Select a card and use the arrow keys to move it.</span>
          )}
        </p>
        {!readOnly ? (
          <button
            type="button"
            className="button button-primary"
            onClick={() => openAdd('TODO')}
            id="add-task-top"
          >
            <Icon name="plus" size={16} />
            Add task
          </button>
        ) : null}
      </div>

      <div className="board" role="region" aria-label={`Project board ${project.name}`}>
        {COLUMN_ORDER.map((status) => {
          const content = columnFrom(status);
          const titleId = `column-${status}`;
          return (
            <section
              key={status}
              className="board-column"
              data-status={status}
              aria-labelledby={titleId}
            >
              <div className="column-header">
                <h2 className="column-title" id={titleId}>
                  <span className="column-dot" aria-hidden="true" />
                  <span>{TASK_STATUS_LABELS[status]}</span>
                  <span className="column-count">
                    {content.length}
                    <span className="sr-only"> {content.length === 1 ? 'task' : 'tasks'}</span>
                  </span>
                </h2>
              </div>

              {content.length === 0 ? (
                <p className="column-empty">No tasks in this column yet.</p>
              ) : (
                <ol className="column-list" aria-label={`Tasks: ${TASK_STATUS_LABELS[status]}`}>
                  {content.map((task, index) => {
                    const busyCard = busy.has(task.id);
                    const dueDate = formatDateOnly(task.dueDate);
                    const deadlineDate = formatDateOnly(task.deadline);
                    const delay = task.delay;
                    const overdue = delay.level === 'DUE_PASSED' || delay.level === 'DELAYED';
                    const delayDays = Math.max(delay.daysLateDeadline, delay.daysLateDue);
                    return (
                      <li key={task.id}>
                        <article
                          id={`task-${task.id}`}
                          className={cn('task-card', busyCard && 'busy')}
                          tabIndex={readOnly ? undefined : 0}
                          aria-busy={busyCard || undefined}
                          aria-label={readOnly ? undefined : `Task card ${task.title}`}
                          onKeyDown={(event) => onCardKeyDown(event, task)}
                        >
                          <h3 className="task-title">
                            <Link
                              href={`/projects/${project.id}/tasks/${task.id}`}
                              className="task-title-link"
                            >
                              {task.title}
                            </Link>
                          </h3>
                          {task.description ? (
                            <p className="task-description">{task.description}</p>
                          ) : null}

                          <div className="task-meta">
                            <span className={cn('badge', PRIORITY_CLASSES[task.priority])}>
                              Priority {TASK_PRIORITY_LABELS[task.priority]}
                            </span>
                            {task.assignee ? (
                              <span className="task-assignee">
                                <span
                                  className="av av-xs"
                                  data-tone={toneFrom(task.assignee.id)}
                                  aria-hidden="true"
                                >
                                  {initials(task.assignee.name)}
                                </span>
                                <span>{task.assignee.name}</span>
                              </span>
                            ) : (
                              <span className="task-assignee">Unassigned</span>
                            )}
                            {dueDate ? (
                              <span
                                className={cn('task-due', overdue && 'overdue')}
                                suppressHydrationWarning
                              >
                                <Icon name="clock" size={13} />
                                <span suppressHydrationWarning>
                                  {delay.level === 'DUE_PASSED'
                                    ? 'Due passed · '
                                    : overdue
                                      ? 'Overdue · '
                                      : 'Due '}
                                  {dueDate}
                                </span>
                              </span>
                            ) : null}
                            {deadlineDate ? (
                              <span
                                className={cn(
                                  'task-due',
                                  delay.level === 'DELAYED' && delay.daysLateDeadline > 0 && 'overdue',
                                )}
                                suppressHydrationWarning
                              >
                                <Icon name="flag" size={13} />
                                <span suppressHydrationWarning>
                                  {delay.level === 'DELAYED' && delay.daysLateDeadline > 0
                                    ? 'Past deadline · '
                                    : 'Deadline '}
                                  {deadlineDate}
                                </span>
                              </span>
                            ) : null}
                            {delay.level === 'DUE_PASSED' ? (
                              <span className="badge warning" suppressHydrationWarning>
                                Due passed · {delay.daysLateDue}d
                              </span>
                            ) : null}
                            {delay.level === 'DELAYED' ? (
                              <span className="badge danger" suppressHydrationWarning>
                                Delayed · {delayDays}d
                              </span>
                            ) : null}
                            {delay.level === 'DONE_LATE' ? (
                              <span className="badge warning" suppressHydrationWarning>
                                Done late · {delayDays}d
                              </span>
                            ) : null}
                            {task.fileCount > 0 && (
                              <Link className="task-assignee" href={`/projects/${project.id}/tasks/${task.id}#attachments`}>
                                <Icon name="paperclip" size={14} />
                                {task.fileCount} {task.fileCount === 1 ? 'attachment' : 'attachments'}
                              </Link>
                            )}
                            {task.checklist.total > 0 ? (
                              <span className="task-assignee">
                                <Icon name="checkCircle" size={13} />
                                <span>
                                  Checklist {task.checklist.done}/{task.checklist.total}
                                </span>
                              </span>
                            ) : null}
                          </div>

                          {!readOnly ? (
                            <div className="task-actions">
                              <button
                                type="button"
                                id={`task-${task.id}-up`}
                                className="button button-small"
                                disabled={busyCard || index === 0}
                                onClick={() => {
                                  const original = content[index];
                                  if (!original) return;
                                  void move(original, status, index - 1, 'up');
                                }}
                              >
                                <Icon name="arrowUp" size={14} />
                                Move up
                              </button>
                              <button
                                type="button"
                                id={`task-${task.id}-down`}
                                className="button button-small"
                                disabled={busyCard || index === content.length - 1}
                                onClick={() => {
                                  const original = content[index];
                                  if (!original) return;
                                  void move(original, status, index + 1, 'down');
                                }}
                              >
                                <Icon name="arrowDown" size={14} />
                                Move down
                              </button>
                              <button
                                type="button"
                                id={`task-${task.id}-edit`}
                                className="button button-small"
                                disabled={busyCard}
                                onClick={() => openEdit(task)}
                              >
                                <Icon name="edit" size={14} />
                                Edit
                              </button>
                              <button
                                type="button"
                                id={`task-${task.id}-delete`}
                                className="button button-small"
                                disabled={busyCard}
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeleteTarget(task);
                                }}
                                aria-label={`Delete task ${task.title}`}
                              >
                                <Icon name="trash" size={14} />
                                Delete
                              </button>
                              <div className="task-move">
                                <label htmlFor={`task-${task.id}-move`}>Move to</label>
                                <SelectMenu
                                  id={`task-${task.id}-move`}
                                  value={task.status}
                                  disabled={busyCard}
                                  ariaLabel={`Move ${task.title} to column, current ${TASK_STATUS_LABELS[task.status]}`}
                                  options={MOVE_OPTIONS}
                                  onChange={(destination) => {
                                    if (!COLUMN_ORDER.includes(destination as TaskStatus)) return;
                                    void move(task, destination as TaskStatus, 99_999, 'move');
                                  }}
                                />
                              </div>
                            </div>
                          ) : null}
                        </article>
                      </li>
                    );
                  })}
                </ol>
              )}

              {!readOnly ? (
                <button
                  type="button"
                  id={`add-${status}`}
                  className="column-add"
                  onClick={() => openAdd(status)}
                  aria-label={`Add task in the ${TASK_STATUS_LABELS[status]} column`}
                >
                  <Icon name="plus" size={15} />
                  Add task
                </button>
              ) : null}
            </section>
          );
        })}
      </div>

      <Dialog
        open={form !== null}
        close={() => {
          if (!saving) setForm(null);
        }}
        size="md"
        title={form?.mode === 'edit' ? 'Edit task' : 'Add task'}
        description={
          form?.mode === 'edit'
            ? 'Changes will be visible on the Board immediately.'
            : form
              ? `The new task will be added to the ${TASK_STATUS_LABELS[form.status]} column.`
              : undefined
        }
        footer={
          <>
            <button
              type="button"
              className="button"
              disabled={saving}
              onClick={() => setForm(null)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="form-task"
              className="button button-primary"
              disabled={saving}
            >
              {saving ? 'Saving...' : form?.mode === 'edit' ? 'Save changes' : 'Add task'}
            </button>
          </>
        }
      >
        <form id="form-task" className="form" onSubmit={saveTask} noValidate>
          {formError ? (
            <div className="form-alert error" role="alert">
              <Icon name="alert" size={16} />
              <span>{formError}</span>
            </div>
          ) : null}

          <div className="form-field">
            <label className="form-label" htmlFor="task-title">
              Task title
            </label>
            <input
              ref={titleRef}
              id="task-title"
              name="title"
              className="form-input"
              type="text"
              value={value.title}
              maxLength={200}
              required
              autoComplete="off"
              onChange={(e) => setValue({ ...value, title: e.target.value })}
              aria-invalid={fieldErrors.title ? true : undefined}
              aria-describedby={fieldErrors.title ? 'task-title-error' : undefined}
              disabled={saving}
            />
            {fieldErrors.title ? (
              <p className="form-error" id="task-title-error" role="alert">
                {fieldErrors.title}
              </p>
            ) : null}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="task-description">
              Description <span className="form-hint">(optional)</span>
            </label>
            <textarea
              id="task-description"
              name="description"
              className="form-input"
              value={value.description}
              maxLength={5000}
              rows={3}
              onChange={(e) => setValue({ ...value, description: e.target.value })}
              aria-invalid={fieldErrors.description ? true : undefined}
              aria-describedby={fieldErrors.description ? 'task-description-error' : undefined}
              disabled={saving}
            />
            {fieldErrors.description ? (
              <p className="form-error" id="task-description-error" role="alert">
                {fieldErrors.description}
              </p>
            ) : null}
          </div>

          <div className="form-grid-2">
            <div className="form-field">
              <label className="form-label" htmlFor="task-priority">
                Priority
              </label>
              <select
                id="task-priority"
                name="priority"
                className="form-input"
                value={value.priority}
                onChange={(e) => setValue({ ...value, priority: e.target.value as TaskPriority })}
                aria-invalid={fieldErrors.priority ? true : undefined}
                aria-describedby={fieldErrors.priority ? 'task-priority-error' : undefined}
                disabled={saving}
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {TASK_PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
              {fieldErrors.priority ? (
                <p className="form-error" id="task-priority-error" role="alert">
                  {fieldErrors.priority}
                </p>
              ) : null}
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="task-due">
                Due date <span className="form-hint">(optional)</span>
              </label>
              <input
                id="task-due"
                name="dueDate"
                className="form-input"
                type="date"
                value={value.dueDate}
                onChange={(e) => setValue({ ...value, dueDate: e.target.value })}
                aria-invalid={fieldErrors.dueDate ? true : undefined}
                aria-describedby={fieldErrors.dueDate ? 'task-due-error' : undefined}
                disabled={saving}
              />
              {fieldErrors.dueDate ? (
                <p className="form-error" id="task-due-error" role="alert">
                  {fieldErrors.dueDate}
                </p>
              ) : null}
            </div>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="task-deadline">
              Deadline <span className="form-hint">(optional, must be on or after due date)</span>
            </label>
            <input
              id="task-deadline"
              name="deadline"
              className="form-input"
              type="date"
              value={value.deadline}
              min={value.dueDate || undefined}
              onChange={(e) => setValue({ ...value, deadline: e.target.value })}
              aria-invalid={fieldErrors.deadline ? true : undefined}
              aria-describedby={fieldErrors.deadline ? 'task-deadline-error' : undefined}
              disabled={saving}
            />
            {fieldErrors.deadline ? (
              <p className="form-error" id="task-deadline-error" role="alert">
                {fieldErrors.deadline}
              </p>
            ) : null}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="task-assignee">
              Assignee <span className="form-hint">(optional)</span>
            </label>
            <select
              id="task-assignee"
              name="assigneeId"
              className="form-input"
              value={value.assigneeId}
              onChange={(e) => setValue({ ...value, assigneeId: e.target.value })}
              aria-invalid={fieldErrors.assigneeId ? true : undefined}
              aria-describedby={fieldErrors.assigneeId ? 'task-assignee-error' : undefined}
              disabled={saving}
            >
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.name}
                </option>
              ))}
            </select>
            {fieldErrors.assigneeId ? (
              <p className="form-error" id="task-assignee-error" role="alert">
                {fieldErrors.assigneeId}
              </p>
            ) : null}
            {fieldErrors._form ? (
              <p className="form-error" role="alert">
                {fieldErrors._form}
              </p>
            ) : null}
          </div>
          {form && (
            <AttachmentInput
              label="Task attachments (optional)"
              files={attachments}
              count={form.mode === 'edit' ? form.task.fileCount : 0}
              disabled={saving}
              error={fieldErrors.file}
              onChange={(files) => {
                setAttachments(files);
                setFieldErrors({ ...fieldErrors, file: '' });
              }}
            />
          )}
        </form>
      </Dialog>

      <Dialog
        open={deleteTarget !== null}
        close={() => {
          if (!saving) setDeleteTarget(null);
        }}
        size="sm"
        title="Delete task?"
        description={
          deleteTarget ? (
            <>
              Task <strong>{deleteTarget.title}</strong> will be permanently deleted.
            </>
          ) : undefined
        }
        footer={
          <>
            <button
              type="button"
              className="button"
              disabled={saving}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="button button-danger"
              disabled={saving}
              onClick={() => void deleteTask()}
            >
              {saving ? 'Deleting...' : 'Delete task'}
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
            The checklist and comments along with all task attachments will also be deleted and
            cannot be recovered. Other cards in the same column will close the gap, and project
            progress will be recalculated.
          </p>
        </div>
      </Dialog>
    </div>
  );
}
