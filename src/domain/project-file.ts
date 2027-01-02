/**
 * Project image file domain rules (pure, no I/O).
 *
 * - Only PNG, JPEG, or WebP are accepted.
 * - Validation is based on the file content magic bytes, not just the client
 *   MIME type, so HTML/SVG/text files disguised as images are still rejected.
 * - Maximum size 2 MB per file.
 */

export const PROJECT_FILE_MAX_MB = 2;
export const PROJECT_FILE_MAX_BYTES = PROJECT_FILE_MAX_MB * 1024 * 1024;
export const PROJECT_FILE_HINT = 'PNG, JPG, or WebP, max 2 MB per image.';
export const PROJECT_FILE_UNSUPPORTED_MESSAGE = 'Image format must be PNG, JPG, or WebP.';
export const PROJECT_FILE_TOO_LARGE_MESSAGE = `Image size must be at most ${PROJECT_FILE_MAX_MB} MB.`;
export const PROJECT_FILE_EMPTY_MESSAGE = 'Image file is empty.';
export const PROJECT_FILE_NAME_MAX = 200;

export const PROJECT_FILE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export type ProjectFileMime = (typeof PROJECT_FILE_MIME_TYPES)[number];

export type ProjectFileErrorCode = 'EMPTY' | 'TOO_LARGE' | 'UNSUPPORTED_TYPE';

export type ProjectFileValidation =
  | { readonly ok: true; readonly mime: ProjectFileMime }
  | { readonly ok: false; readonly code: ProjectFileErrorCode; readonly message: string };

function matchesAt(bytes: Uint8Array, offset: number, signature: readonly number[]): boolean {
  if (bytes.length < offset + signature.length) return false;
  return signature.every((value, index) => bytes[offset + index] === value);
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const JPEG_SIGNATURE = [0xff, 0xd8, 0xff] as const;
const RIFF_SIGNATURE = [0x52, 0x49, 0x46, 0x46] as const; // "RIFF"
const WEBP_SIGNATURE = [0x57, 0x45, 0x42, 0x50] as const; // "WEBP"

/** Detect image type from magic bytes. Returns null if not a supported image. */
export function detectProjectFileMime(bytes: Uint8Array): ProjectFileMime | null {
  if (matchesAt(bytes, 0, PNG_SIGNATURE)) return 'image/png';
  if (matchesAt(bytes, 0, JPEG_SIGNATURE)) return 'image/jpeg';
  if (matchesAt(bytes, 0, RIFF_SIGNATURE) && matchesAt(bytes, 8, WEBP_SIGNATURE)) return 'image/webp';
  return null;
}

export function validateProjectFile(bytes: Uint8Array): ProjectFileValidation {
  if (bytes.length === 0) {
    return { ok: false, code: 'EMPTY', message: PROJECT_FILE_EMPTY_MESSAGE };
  }
  if (bytes.length > PROJECT_FILE_MAX_BYTES) {
    return { ok: false, code: 'TOO_LARGE', message: PROJECT_FILE_TOO_LARGE_MESSAGE };
  }
  const mime = detectProjectFileMime(bytes);
  if (!mime) {
    return { ok: false, code: 'UNSUPPORTED_TYPE', message: PROJECT_FILE_UNSUPPORTED_MESSAGE };
  }
  return { ok: true, mime };
}

/**
 * Sanitize a client-provided filename: strip path components, control
 * characters, header/HTML-unsafe characters, and limit the length while
 * preserving the extension.
 */
export function sanitizeProjectFilename(raw: string): string {
  const base = raw.split(/[\\/]/).pop() ?? '';
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f"<>:|?*]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length === 0) return 'image';
  if (cleaned.length <= PROJECT_FILE_NAME_MAX) return cleaned;
  const dot = cleaned.lastIndexOf('.');
  if (dot > 0 && cleaned.length - dot <= 16) {
    const ext = cleaned.slice(dot);
    return `${cleaned.slice(0, PROJECT_FILE_NAME_MAX - ext.length)}${ext}`;
  }
  return cleaned.slice(0, PROJECT_FILE_NAME_MAX);
}
