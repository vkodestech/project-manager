/**
 * Division (divisi) domain rules (pure, no I/O).
 *
 * A division is an organisational grouping inside one team/workspace. It is
 * optional on members, invitations, and projects, and deleting a division
 * leaves those records intact (divisionId becomes null).
 *
 * Names are required (1–80 characters) and unique per team
 * case-insensitively, matching the functional index
 * "Division_team_name_lower_key".
 */

import type { ValidationResult } from './projects';

export const DIVISION_NAME_MAX = 80;
export const DIVISION_DESCRIPTION_MAX = 500;

export interface DivisionInput {
  readonly name: string;
  readonly description: string | null;
}

function hasField(body: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(body, key);
}

function validateName(raw: unknown, fields: Record<string, string>): string {
  if (typeof raw !== 'string') {
    fields.name = 'Division name is required.';
    return '';
  }
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name.length === 0) {
    fields.name = 'Division name is required.';
    return '';
  }
  if (name.length > DIVISION_NAME_MAX) {
    fields.name = `Division name must be at most ${DIVISION_NAME_MAX} characters.`;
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
  if (description.length > DIVISION_DESCRIPTION_MAX) {
    fields.description = `Description must be at most ${DIVISION_DESCRIPTION_MAX} characters.`;
    return null;
  }
  return description.length === 0 ? null : description;
}

export function validateDivisionCreate(body: Record<string, unknown>): ValidationResult<DivisionInput> {
  const fields: Record<string, string> = {};
  const name = validateName(body.name, fields);
  const description = validateDescription(body.description, fields);
  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value: { name, description } };
}

export function validateDivisionUpdate(
  body: Record<string, unknown>,
): ValidationResult<Partial<DivisionInput>> {
  const fields: Record<string, string> = {};
  const value: { name?: string; description?: string | null } = {};

  if (hasField(body, 'name')) value.name = validateName(body.name, fields);
  if (hasField(body, 'description')) value.description = validateDescription(body.description, fields);

  if (Object.keys(fields).length === 0 && value.name === undefined && value.description === undefined) {
    fields._form = 'No changes were sent.';
  }
  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value };
}

/** Division name comparison key (trim + collapse spaces + lowercase). */
export function divisionNameKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Read an optional divisionId from a request body. Returns:
 * - `undefined` when the field is absent,
 * - `null` when explicitly cleared (null or empty string),
 * - a trimmed id string otherwise.
 * Throws a field error through the provided fields map when malformed.
 */
export function readOptionalDivisionId(
  body: Record<string, unknown>,
  fields: Record<string, string>,
): string | null | undefined {
  if (!hasField(body, 'divisionId')) return undefined;
  const raw = body.divisionId;
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'string') {
    fields.divisionId = 'Invalid division.';
    return undefined;
  }
  const id = raw.trim();
  if (id.length === 0) return null;
  if (id.length > 64) {
    fields.divisionId = 'Invalid division.';
    return undefined;
  }
  return id;
}
