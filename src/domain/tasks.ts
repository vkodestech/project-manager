/**
 * Task and Board domain rules (pure, no I/O).
 *
 * F5/F6:
 * - Title is required, 1–200 characters; status/priority must be valid enum
 *   values; due date and deadline are dates without time (strict YYYY-MM-DD
 *   format). When both are set, deadline must be on or after dueDate.
 * - Delay is derived (never stored) from dueDate, deadline, status, and
 *   completedAt. Open tasks past due but within deadline are DUE_PASSED; past
 *   deadline (or past due with no deadline) are DELAYED. Done tasks are
 *   DONE_ON_TIME / DONE_LATE based on their completion date.
 * - Board column order: ascending position then id as tie-breaker.
 * - Card moves are deterministic: the card is removed from the source column,
 *   inserted at the clamped target index, then source/target column positions
 *   are compacted to 0..n-1.
 */

import type { ValidationResult } from './projects';

export const TASK_STATUSES = ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const TASK_TITLE_MAX = 200;
export const TASK_DESCRIPTION_MAX = 5000;

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: 'To do',
  IN_PROGRESS: 'In progress',
  REVIEW: 'In review',
  DONE: 'Done',
};

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  URGENT: 'Urgent',
};

export function isTaskStatus(value: unknown): value is TaskStatus {
  return typeof value === 'string' && (TASK_STATUSES as readonly string[]).includes(value);
}

export function isTaskPriority(value: unknown): value is TaskPriority {
  return typeof value === 'string' && (TASK_PRIORITIES as readonly string[]).includes(value);
}

export interface TaskCreateInput {
  readonly title: string;
  readonly description: string | null;
  readonly status: TaskStatus;
  readonly priority: TaskPriority;
  readonly assigneeId: string | null;
  /** Date without time, YYYY-MM-DD format. */
  readonly dueDate: string | null;
  /** Date without time, YYYY-MM-DD format; must be on/after dueDate when both set. */
  readonly deadline: string | null;
}

export interface TaskUpdateInput {
  readonly title?: string;
  readonly description?: string | null;
  readonly priority?: TaskPriority;
  readonly assigneeId?: string | null;
  readonly dueDate?: string | null;
  readonly deadline?: string | null;
}

export interface TaskMoveInput {
  readonly status: TaskStatus;
  readonly position: number;
  readonly version: number;
}

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Validate a real calendar date in YYYY-MM-DD format (e.g. 2026-02-30 is rejected). */
export function isValidDateOnly(value: string): boolean {
  const match = DATE_ONLY_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function dateOnlyToUtcDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

export function utcDateToDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function hasField(body: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(body, key);
}

function readTitle(raw: unknown, fields: Record<string, string>): string {
  if (typeof raw !== 'string') {
    fields.title = 'Task title is required.';
    return '';
  }
  const title = raw.trim();
  if (title.length === 0) {
    fields.title = 'Task title is required.';
    return '';
  }
  if (title.length > TASK_TITLE_MAX) {
    fields.title = `Task title must be at most ${TASK_TITLE_MAX} characters.`;
    return '';
  }
  return title;
}

function readDescription(raw: unknown, fields: Record<string, string>): string | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'string') {
    fields.description = 'Description must be text.';
    return null;
  }
  const description = raw.trim();
  if (description.length > TASK_DESCRIPTION_MAX) {
    fields.description = `Description must be at most ${TASK_DESCRIPTION_MAX} characters.`;
    return null;
  }
  return description.length === 0 ? null : description;
}

function readAssigneeId(raw: unknown, fields: Record<string, string>): string | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'string') {
    fields.assigneeId = 'Invalid assignee.';
    return null;
  }
  const assigneeId = raw.trim();
  if (assigneeId.length === 0) return null;
  if (assigneeId.length > 64) {
    fields.assigneeId = 'Invalid assignee.';
    return null;
  }
  return assigneeId;
}

function readDateField(
  raw: unknown,
  field: 'dueDate' | 'deadline',
  fields: Record<string, string>,
): string | null {
  const label = field === 'dueDate' ? 'due date' : 'deadline';
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'string') {
    fields[field] = `Invalid ${label}.`;
    return null;
  }
  const value = raw.trim();
  if (value.length === 0) return null;
  if (!isValidDateOnly(value)) {
    fields[field] = `Invalid ${label} (use YYYY-MM-DD format).`;
    return null;
  }
  return value;
}

function readDueDate(raw: unknown, fields: Record<string, string>): string | null {
  return readDateField(raw, 'dueDate', fields);
}

function readDeadline(raw: unknown, fields: Record<string, string>): string | null {
  return readDateField(raw, 'deadline', fields);
}

/** Merged-schedule validation used by PATCH when only one date is supplied. */
export function validateTaskSchedule(
  dueDate: string | null,
  deadline: string | null,
): { readonly deadline?: string } | null {
  if (dueDate && deadline && deadline < dueDate) {
    return { deadline: 'Deadline must be on or after the due date.' };
  }
  return null;
}

export function validateTaskCreate(body: Record<string, unknown>): ValidationResult<TaskCreateInput> {
  const fields: Record<string, string> = {};
  const title = readTitle(body.title, fields);
  const description = readDescription(body.description, fields);

  const rawStatus = body.status === undefined ? 'TODO' : body.status;
  if (!isTaskStatus(rawStatus)) fields.status = 'Unknown task status.';

  const rawPriority = body.priority === undefined ? 'MEDIUM' : body.priority;
  if (!isTaskPriority(rawPriority)) fields.priority = 'Unknown task priority.';

  const assigneeId = readAssigneeId(body.assigneeId, fields);
  const dueDate = readDueDate(body.dueDate, fields);
  const deadline = readDeadline(body.deadline, fields);
  const scheduleError = validateTaskSchedule(dueDate, deadline);
  if (scheduleError && !fields.deadline) Object.assign(fields, scheduleError);

  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return {
    ok: true,
    value: {
      title,
      description,
      status: rawStatus as TaskStatus,
      priority: rawPriority as TaskPriority,
      assigneeId,
      dueDate,
      deadline,
    },
  };
}

export function validateTaskUpdate(body: Record<string, unknown>): ValidationResult<TaskUpdateInput> {
  const fields: Record<string, string> = {};
  const value: {
    title?: string;
    description?: string | null;
    priority?: TaskPriority;
    assigneeId?: string | null;
    dueDate?: string | null;
    deadline?: string | null;
  } = {};

  if (hasField(body, 'title')) value.title = readTitle(body.title, fields);
  if (hasField(body, 'description')) value.description = readDescription(body.description, fields);
  if (hasField(body, 'priority')) {
    if (!isTaskPriority(body.priority)) fields.priority = 'Unknown task priority.';
    else value.priority = body.priority;
  }
  if (hasField(body, 'assigneeId')) value.assigneeId = readAssigneeId(body.assigneeId, fields);
  if (hasField(body, 'dueDate')) value.dueDate = readDueDate(body.dueDate, fields);
  if (hasField(body, 'deadline')) value.deadline = readDeadline(body.deadline, fields);

  if (Object.keys(fields).length === 0 && Object.keys(value).length === 0) {
    fields._form = 'No changes were sent.';
  }
  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value };
}

export function validateTaskMove(body: Record<string, unknown>): ValidationResult<TaskMoveInput> {
  const fields: Record<string, string> = {};
  if (!isTaskStatus(body.status)) fields.status = 'Unknown task status.';
  if (
    typeof body.position !== 'number' ||
    !Number.isInteger(body.position) ||
    body.position < 0 ||
    body.position > 100_000
  ) {
    fields.position = 'Invalid destination position.';
  }
  if (
    typeof body.version !== 'number' ||
    !Number.isInteger(body.version) ||
    body.version < 0
  ) {
    fields.version = 'Invalid task version.';
  }
  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return {
    ok: true,
    value: {
      status: body.status as TaskStatus,
      position: body.position as number,
      version: body.version as number,
    },
  };
}

/* ---------- Board order planning ---------- */

export type BoardColumns = Record<TaskStatus, string[]>;

export interface BoardTaskRef {
  readonly id: string;
  readonly status: TaskStatus;
  readonly position: number;
}

export interface TaskPlacement {
  readonly id: string;
  readonly status: TaskStatus;
  readonly position: number;
}

export function buildColumns(tasks: readonly BoardTaskRef[]): BoardColumns {
  const columns: BoardColumns = { TODO: [], IN_PROGRESS: [], REVIEW: [], DONE: [] };
  const sorted = [...tasks].sort((a, b) => {
    if (a.position !== b.position) return a.position - b.position;
    if (a.id === b.id) return 0;
    return a.id < b.id ? -1 : 1;
  });
  for (const task of sorted) {
    if (isTaskStatus(task.status)) columns[task.status].push(task.id);
  }
  return columns;
}

export interface MovePlan {
  readonly columns: BoardColumns;
  readonly moved: TaskPlacement;
  /** All placements in the source & target columns (including the moved card). */
  readonly assignments: readonly TaskPlacement[];
}

/**
 * Plan moving a card to column `targetStatus` at index `targetIndex`.
 * The index is clamped to [0, target column length after the card is removed].
 * Returns null when the card is not found in any column.
 */
export function planTaskMove(
  columns: BoardColumns,
  taskId: string,
  targetStatus: TaskStatus,
  targetIndex: number,
): MovePlan | null {
  const sourceStatus = TASK_STATUSES.find((status) => columns[status].includes(taskId));
  if (!sourceStatus) return null;

  const next: BoardColumns = {
    TODO: [...columns.TODO],
    IN_PROGRESS: [...columns.IN_PROGRESS],
    REVIEW: [...columns.REVIEW],
    DONE: [...columns.DONE],
  };

  next[sourceStatus] = next[sourceStatus].filter((id) => id !== taskId);

  const target = next[targetStatus];
  const index = Math.max(0, Math.min(Math.trunc(targetIndex), target.length));
  target.splice(index, 0, taskId);

  const affected: TaskStatus[] = sourceStatus === targetStatus ? [sourceStatus] : [sourceStatus, targetStatus];
  const assignments: TaskPlacement[] = [];
  for (const status of affected) {
    next[status].forEach((id, position) => assignments.push({ id, status, position }));
  }
  const moved = assignments.find((item) => item.id === taskId);
  if (!moved) return null;
  return { columns: next, moved, assignments };
}

export interface RemovalPlan {
  readonly columns: BoardColumns;
  readonly assignments: readonly TaskPlacement[];
}

/** Plan removing a card and compacting the source column positions. */
export function planTaskRemoval(columns: BoardColumns, taskId: string): RemovalPlan | null {
  const sourceStatus = TASK_STATUSES.find((status) => columns[status].includes(taskId));
  if (!sourceStatus) return null;

  const next: BoardColumns = {
    TODO: [...columns.TODO],
    IN_PROGRESS: [...columns.IN_PROGRESS],
    REVIEW: [...columns.REVIEW],
    DONE: [...columns.DONE],
  };
  next[sourceStatus] = next[sourceStatus].filter((id) => id !== taskId);

  const assignments: TaskPlacement[] = next[sourceStatus].map((id, position) => ({
    id,
    status: sourceStatus,
    position,
  }));
  return { columns: next, assignments };
}

/** Position for appending a new card at the end of a column. */
export function nextPosition(columns: BoardColumns, status: TaskStatus): number {
  return columns[status].length;
}

/* ---------- Display ---------- */

const DATE_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export function formatDateOnly(dateOnly: string | null): string | null {
  if (!dateOnly || !isValidDateOnly(dateOnly)) return null;
  return DATE_FORMATTER.format(dateOnlyToUtcDate(dateOnly));
}

export function isTaskOverdue(
  dueDate: string | null,
  todayDateOnly: string,
  status: TaskStatus,
): boolean {
  if (!dueDate || status === 'DONE') return false;
  return dueDate < todayDateOnly;
}

/** Workspace business timezone used for "today" and completion dates. */
export const TASK_TIME_ZONE = 'Asia/Jakarta';

const JAKARTA_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: TASK_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Today's date (YYYY-MM-DD) in Asia/Jakarta, independent of server timezone. */
export function todayDateOnly(now: Date = new Date()): string {
  const parts = JAKARTA_DATE_FORMATTER.formatToParts(now);
  const year = parts.find((part) => part.type === 'year')?.value ?? '1970';
  const month = parts.find((part) => part.type === 'month')?.value ?? '01';
  const day = parts.find((part) => part.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export type TaskDelayLevel =
  | 'NONE'
  | 'ON_TRACK'
  | 'DUE_PASSED'
  | 'DELAYED'
  | 'DONE_ON_TIME'
  | 'DONE_LATE';

export interface TaskDelayInfo {
  readonly level: TaskDelayLevel;
  /** Whole days past dueDate (0 when not past due / no dueDate). */
  readonly daysLateDue: number;
  /** Whole days past deadline (0 when not past deadline / no deadline). */
  readonly daysLateDeadline: number;
}

export const TASK_DELAY_LABELS: Record<TaskDelayLevel, string> = {
  NONE: 'No schedule',
  ON_TRACK: 'On track',
  DUE_PASSED: 'Due passed',
  DELAYED: 'Delayed',
  DONE_ON_TIME: 'Done on time',
  DONE_LATE: 'Done late',
};

function daysBetween(fromDateOnly: string, toDateOnly: string): number {
  const from = dateOnlyToUtcDate(fromDateOnly).getTime();
  const to = dateOnlyToUtcDate(toDateOnly).getTime();
  return Math.round((to - from) / 86_400_000);
}

function lateDays(referenceDate: string | null, actualDate: string): number {
  if (!referenceDate) return 0;
  return Math.max(0, daysBetween(referenceDate, actualDate));
}

/**
 * Derive task delay state from the schedule and lifecycle. Pure and
 * deterministic: callers pass the reference "today" date (Asia/Jakarta).
 */
export function taskDelayInfo(input: {
  readonly dueDate: string | null;
  readonly deadline: string | null;
  readonly status: TaskStatus;
  readonly completedAt: string | Date | null;
  readonly today: string;
}): TaskDelayInfo {
  const { dueDate, deadline, status, completedAt, today } = input;
  const hasSchedule = dueDate !== null || deadline !== null;

  if (status === 'DONE') {
    if (!hasSchedule || !completedAt) {
      return { level: 'NONE', daysLateDue: 0, daysLateDeadline: 0 };
    }
    const completedDate =
      typeof completedAt === 'string'
        ? completedAt.slice(0, 10)
        : todayDateOnly(completedAt);
    const daysLateDue = lateDays(dueDate, completedDate);
    const daysLateDeadline = lateDays(deadline, completedDate);
    const isLate = daysLateDue > 0 || daysLateDeadline > 0;
    return {
      level: isLate ? 'DONE_LATE' : 'DONE_ON_TIME',
      daysLateDue,
      daysLateDeadline,
    };
  }

  if (!hasSchedule) {
    return { level: 'NONE', daysLateDue: 0, daysLateDeadline: 0 };
  }
  const daysLateDue = lateDays(dueDate, today);
  const daysLateDeadline = lateDays(deadline, today);
  if (deadline && daysLateDeadline > 0) {
    return { level: 'DELAYED', daysLateDue, daysLateDeadline };
  }
  if (dueDate && daysLateDue > 0) {
    return {
      level: deadline ? 'DUE_PASSED' : 'DELAYED',
      daysLateDue,
      daysLateDeadline,
    };
  }
  return { level: 'ON_TRACK', daysLateDue: 0, daysLateDeadline: 0 };
}
