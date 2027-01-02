/**
 * Project domain rules (pure, no I/O).
 *
 * F3 — Manage projects:
 * - Project name is required, 1–160 characters after trimming, unique per team
 *   case-insensitively (enforced in the service + database functional index
 *   "Project_team_name_lower_key").
 * - Description is optional.
 * - Progress = number of DONE tasks ÷ total tasks, rounded to the nearest
 *   integer; when total is 0, the displayed text is "No tasks yet".
 */

import { readOptionalDivisionId } from './divisions';

export const PROJECT_NAME_MAX = 160;
export const PROJECT_DESCRIPTION_MAX = 4000;

export const PROJECT_STATUSES = ['ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  ACTIVE: 'Active',
  ON_HOLD: 'On hold',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export function isProjectStatus(value: unknown): value is ProjectStatus {
  return typeof value === 'string' && (PROJECT_STATUSES as readonly string[]).includes(value);
}

export interface FieldErrors {
  readonly [field: string]: string;
}

export type ValidationResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly fields: FieldErrors };

export interface ProjectInput {
  readonly name: string;
  readonly description: string | null;
  readonly status: ProjectStatus;
  readonly divisionId: string | null;
}

export interface ProjectProgress {
  readonly total: number;
  readonly done: number;
  /** 0–100, or null when there are no tasks yet. */
  readonly percent: number | null;
  /** "No tasks yet" or "NN%". */
  readonly label: string;
}

function hasField(body: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(body, key);
}

function validateName(raw: unknown, fields: Record<string, string>): string {
  if (typeof raw !== 'string') {
    fields.name = 'Project name is required.';
    return '';
  }
  const name = raw.trim();
  if (name.length === 0) {
    fields.name = 'Project name is required.';
    return '';
  }
  if (name.length > PROJECT_NAME_MAX) {
    fields.name = `Project name must be at most ${PROJECT_NAME_MAX} characters.`;
    return '';
  }
  return name;
}

function validateDescription(raw: unknown, fields: Record<string, string>): string | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'string') {
    fields.description = 'Description must be text.';
    return null;
  }
  const description = raw.trim();
  if (description.length > PROJECT_DESCRIPTION_MAX) {
    fields.description = `Description must be at most ${PROJECT_DESCRIPTION_MAX} characters.`;
    return null;
  }
  return description.length === 0 ? null : description;
}

function validateStatus(raw: unknown, fields: Record<string, string>): void {
  if (!isProjectStatus(raw)) fields.status = 'Unknown project status.';
}

export function validateProjectCreate(body: Record<string, unknown>): ValidationResult<ProjectInput> {
  const fields: Record<string, string> = {};
  const name = validateName(body.name, fields);
  const description = validateDescription(body.description, fields);
  const rawStatus = body.status === undefined ? 'ACTIVE' : body.status;
  validateStatus(rawStatus, fields);
  const divisionId = readOptionalDivisionId(body, fields) ?? null;
  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return {
    ok: true,
    value: { name, description, status: rawStatus as ProjectStatus, divisionId },
  };
}

export function validateProjectUpdate(
  body: Record<string, unknown>,
): ValidationResult<Partial<ProjectInput>> {
  const fields: Record<string, string> = {};
  const value: {
    name?: string;
    description?: string | null;
    status?: ProjectStatus;
    divisionId?: string | null;
  } = {};

  if (hasField(body, 'name')) value.name = validateName(body.name, fields);
  if (hasField(body, 'description')) value.description = validateDescription(body.description, fields);
  if (hasField(body, 'status')) {
    validateStatus(body.status, fields);
    if (isProjectStatus(body.status)) value.status = body.status;
  }
  if (hasField(body, 'divisionId')) {
    const divisionId = readOptionalDivisionId(body, fields);
    if (!fields.divisionId) value.divisionId = divisionId ?? null;
  }

  if (
    Object.keys(fields).length === 0 &&
    value.name === undefined &&
    value.description === undefined &&
    value.status === undefined &&
    value.divisionId === undefined
  ) {
    fields._form = 'No changes were sent.';
  }
  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value };
}

/** Project name comparison key (trim + lowercase) for duplicate detection. */
export function projectNameKey(name: string): string {
  return name.trim().toLowerCase();
}

export function projectProgress(done: number, total: number): ProjectProgress {
  const safeTotal = Number.isFinite(total) && total > 0 ? Math.trunc(total) : 0;
  if (safeTotal === 0) {
    return { total: 0, done: 0, percent: null, label: 'No tasks yet' };
  }
  const safeDone = Math.min(Math.max(Number.isFinite(done) ? Math.trunc(done) : 0, 0), safeTotal);
  const percent = Math.round((safeDone / safeTotal) * 100);
  return { total: safeTotal, done: safeDone, percent, label: `${percent}%` };
}
