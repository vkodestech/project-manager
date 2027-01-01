/**
 * Aturan domain proyek (murni, tanpa I/O).
 *
 * F3 — Kelola proyek:
 * - Nama proyek wajib, 1–160 karakter setelah trim, unik per tim secara
 *   case-insensitive (ditegakkan di service + index fungsional database
 *   "Project_team_name_lower_key").
 * - Deskripsi opsional.
 * - Progres = jumlah tugas DONE ÷ total tugas, dibulatkan ke bilangan bulat
 *   terdekat; bila total 0, teks yang ditampilkan "Belum ada tugas".
 */

export const PROJECT_NAME_MAX = 160;
export const PROJECT_DESCRIPTION_MAX = 4000;

export interface FieldErrors {
  readonly [field: string]: string;
}

export type ValidationResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly fields: FieldErrors };

export interface ProjectInput {
  readonly name: string;
  readonly description: string | null;
}

export interface ProjectProgress {
  readonly total: number;
  readonly done: number;
  /** 0–100, atau null bila belum ada tugas. */
  readonly percent: number | null;
  /** "Belum ada tugas" atau "NN%". */
  readonly label: string;
}

function hasField(body: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(body, key);
}

function validateName(raw: unknown, fields: Record<string, string>): string {
  if (typeof raw !== 'string') {
    fields.name = 'Nama proyek wajib diisi.';
    return '';
  }
  const name = raw.trim();
  if (name.length === 0) {
    fields.name = 'Nama proyek wajib diisi.';
    return '';
  }
  if (name.length > PROJECT_NAME_MAX) {
    fields.name = `Nama proyek maksimal ${PROJECT_NAME_MAX} karakter.`;
    return '';
  }
  return name;
}

function validateDescription(raw: unknown, fields: Record<string, string>): string | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'string') {
    fields.description = 'Deskripsi harus berupa teks.';
    return null;
  }
  const description = raw.trim();
  if (description.length > PROJECT_DESCRIPTION_MAX) {
    fields.description = `Deskripsi maksimal ${PROJECT_DESCRIPTION_MAX} karakter.`;
    return null;
  }
  return description.length === 0 ? null : description;
}

export function validateProjectCreate(body: Record<string, unknown>): ValidationResult<ProjectInput> {
  const fields: Record<string, string> = {};
  const name = validateName(body.name, fields);
  const description = validateDescription(body.description, fields);
  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value: { name, description } };
}

export function validateProjectUpdate(
  body: Record<string, unknown>,
): ValidationResult<Partial<ProjectInput>> {
  const fields: Record<string, string> = {};
  const value: { name?: string; description?: string | null } = {};

  if (hasField(body, 'name')) value.name = validateName(body.name, fields);
  if (hasField(body, 'description')) value.description = validateDescription(body.description, fields);

  if (Object.keys(fields).length === 0 && value.name === undefined && value.description === undefined) {
    fields._form = 'Tidak ada perubahan yang dikirim.';
  }
  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value };
}

/** Kunci perbandingan nama proyek (trim + lowercase) untuk deteksi duplikat. */
export function projectNameKey(name: string): string {
  return name.trim().toLowerCase();
}

export function projectProgress(done: number, total: number): ProjectProgress {
  const safeTotal = Number.isFinite(total) && total > 0 ? Math.trunc(total) : 0;
  if (safeTotal === 0) {
    return { total: 0, done: 0, percent: null, label: 'Belum ada tugas' };
  }
  const safeDone = Math.min(Math.max(Number.isFinite(done) ? Math.trunc(done) : 0, 0), safeTotal);
  const percent = Math.round((safeDone / safeTotal) * 100);
  return { total: safeTotal, done: safeDone, percent, label: `${percent}%` };
}
