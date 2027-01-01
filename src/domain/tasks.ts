/**
 * Aturan domain tugas dan Board (murni, tanpa I/O).
 *
 * F5/F6:
 * - Judul wajib 1–200 karakter; status/prioritas hanya nilai enum yang sah;
 *   tenggat berupa tanggal tanpa waktu (format ketat YYYY-MM-DD).
 * - Urutan kolom Board: position menaik lalu id sebagai tie-breaker.
 * - Pindah kartu dihitung deterministik: kartu dikeluarkan dari kolom asal,
 *   disisipkan di indeks tujuan yang di-clamp, lalu posisi kolom asal/tujuan
 *   dirapatkan menjadi 0..n-1.
 */

import type { ValidationResult } from './projects';

export const TASK_STATUSES = ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const TASK_TITLE_MAX = 200;
export const TASK_DESCRIPTION_MAX = 5000;

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: 'Akan Dikerjakan',
  IN_PROGRESS: 'Sedang Dikerjakan',
  REVIEW: 'Ditinjau',
  DONE: 'Selesai',
};

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  LOW: 'Rendah',
  MEDIUM: 'Sedang',
  HIGH: 'Tinggi',
  URGENT: 'Mendesak',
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
  /** Tanggal tanpa waktu, format YYYY-MM-DD. */
  readonly dueDate: string | null;
}

export interface TaskUpdateInput {
  readonly title?: string;
  readonly description?: string | null;
  readonly priority?: TaskPriority;
  readonly assigneeId?: string | null;
  readonly dueDate?: string | null;
}

export interface TaskMoveInput {
  readonly status: TaskStatus;
  readonly position: number;
  readonly version: number;
}

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Validasi tanggal kalender nyata berformat YYYY-MM-DD (mis. 2026-02-30 ditolak). */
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
    fields.title = 'Judul tugas wajib diisi.';
    return '';
  }
  const title = raw.trim();
  if (title.length === 0) {
    fields.title = 'Judul tugas wajib diisi.';
    return '';
  }
  if (title.length > TASK_TITLE_MAX) {
    fields.title = `Judul tugas maksimal ${TASK_TITLE_MAX} karakter.`;
    return '';
  }
  return title;
}

function readDescription(raw: unknown, fields: Record<string, string>): string | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'string') {
    fields.description = 'Deskripsi harus berupa teks.';
    return null;
  }
  const description = raw.trim();
  if (description.length > TASK_DESCRIPTION_MAX) {
    fields.description = `Deskripsi maksimal ${TASK_DESCRIPTION_MAX} karakter.`;
    return null;
  }
  return description.length === 0 ? null : description;
}

function readAssigneeId(raw: unknown, fields: Record<string, string>): string | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'string') {
    fields.assigneeId = 'Penanggung jawab tidak valid.';
    return null;
  }
  const assigneeId = raw.trim();
  if (assigneeId.length === 0) return null;
  if (assigneeId.length > 64) {
    fields.assigneeId = 'Penanggung jawab tidak valid.';
    return null;
  }
  return assigneeId;
}

function readDueDate(raw: unknown, fields: Record<string, string>): string | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'string') {
    fields.dueDate = 'Tanggal tenggat tidak valid.';
    return null;
  }
  const dueDate = raw.trim();
  if (dueDate.length === 0) return null;
  if (!isValidDateOnly(dueDate)) {
    fields.dueDate = 'Tanggal tenggat tidak valid (gunakan format YYYY-MM-DD).';
    return null;
  }
  return dueDate;
}

export function validateTaskCreate(body: Record<string, unknown>): ValidationResult<TaskCreateInput> {
  const fields: Record<string, string> = {};
  const title = readTitle(body.title, fields);
  const description = readDescription(body.description, fields);

  const rawStatus = body.status === undefined ? 'TODO' : body.status;
  if (!isTaskStatus(rawStatus)) fields.status = 'Status tugas tidak dikenal.';

  const rawPriority = body.priority === undefined ? 'MEDIUM' : body.priority;
  if (!isTaskPriority(rawPriority)) fields.priority = 'Prioritas tugas tidak dikenal.';

  const assigneeId = readAssigneeId(body.assigneeId, fields);
  const dueDate = readDueDate(body.dueDate, fields);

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
  } = {};

  if (hasField(body, 'title')) value.title = readTitle(body.title, fields);
  if (hasField(body, 'description')) value.description = readDescription(body.description, fields);
  if (hasField(body, 'priority')) {
    if (!isTaskPriority(body.priority)) fields.priority = 'Prioritas tugas tidak dikenal.';
    else value.priority = body.priority;
  }
  if (hasField(body, 'assigneeId')) value.assigneeId = readAssigneeId(body.assigneeId, fields);
  if (hasField(body, 'dueDate')) value.dueDate = readDueDate(body.dueDate, fields);

  if (Object.keys(fields).length === 0 && Object.keys(value).length === 0) {
    fields._form = 'Tidak ada perubahan yang dikirim.';
  }
  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value };
}

export function validateTaskMove(body: Record<string, unknown>): ValidationResult<TaskMoveInput> {
  const fields: Record<string, string> = {};
  if (!isTaskStatus(body.status)) fields.status = 'Status tugas tidak dikenal.';
  if (
    typeof body.position !== 'number' ||
    !Number.isInteger(body.position) ||
    body.position < 0 ||
    body.position > 100_000
  ) {
    fields.position = 'Posisi tujuan tidak valid.';
  }
  if (
    typeof body.version !== 'number' ||
    !Number.isInteger(body.version) ||
    body.version < 0
  ) {
    fields.version = 'Versi tugas tidak valid.';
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

/* ---------- Perencanaan urutan Board ---------- */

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
  /** Semua penempatan pada kolom asal & tujuan (termasuk kartu yang pindah). */
  readonly assignments: readonly TaskPlacement[];
}

/**
 * Rencanakan perpindahan kartu ke kolom `targetStatus` pada indeks `targetIndex`.
 * Indeks di-clamp ke [0, panjang kolom tujuan setelah kartu dikeluarkan].
 * Mengembalikan null bila kartu tidak ditemukan di kolom mana pun.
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

/** Rencanakan penghapusan kartu dan perapatan posisi kolom asal. */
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

/** Posisi untuk menambahkan kartu baru di akhir kolom. */
export function nextPosition(columns: BoardColumns, status: TaskStatus): number {
  return columns[status].length;
}

/* ---------- Tampilan ---------- */

const TANGGAL_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export function formatDateOnly(dateOnly: string | null): string | null {
  if (!dateOnly || !isValidDateOnly(dateOnly)) return null;
  return TANGGAL_FORMATTER.format(dateOnlyToUtcDate(dateOnly));
}

export function isTaskOverdue(
  dueDate: string | null,
  todayDateOnly: string,
  status: TaskStatus,
): boolean {
  if (!dueDate || status === 'DONE') return false;
  return dueDate < todayDateOnly;
}

export function todayDateOnly(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}
