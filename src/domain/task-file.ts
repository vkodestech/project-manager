import { detectProjectFileMime, sanitizeProjectFilename } from './project-file';

export const TASK_FILE_MAX_BYTES = 2 * 1024 * 1024;
export const TASK_UPLOAD_MAX_BYTES = 3 * 1024 * 1024;
export const TASK_FILE_LIMIT = 10;
export const TASK_FILE_LIMIT_MESSAGE = `At most ${TASK_FILE_LIMIT} attachments per task.`;
export const TASK_UPLOAD_SIZE_MESSAGE = 'Total attachment size must be at most 3 MB per upload.';
export const TASK_FILE_HINT = 'PDF, PNG, JPG, or WebP. Max 2 MB per file, 3 MB per upload.';
const FORMAT_ERROR = 'Attachment format must be PDF, PNG, JPG, or WebP and match the file extension.';

const extensions = new Map([
  ['pdf', 'application/pdf'], ['png', 'image/png'], ['jpg', 'image/jpeg'],
  ['jpeg', 'image/jpeg'], ['webp', 'image/webp'],
]);
export const TASK_FILE_ACCEPT = Array.from(extensions.keys(), (ext) => `.${ext}`).join(',');

function expectedMime(name: string) {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? extensions.get(name.slice(dot + 1).toLowerCase()) : undefined;
}

export function validateTaskSelection(files: readonly Pick<File, 'name' | 'size'>[], existing = 0): string | null {
  if (files.length + existing > TASK_FILE_LIMIT) return TASK_FILE_LIMIT_MESSAGE;
  let total = 0;
  for (const file of files) {
    if (!file.size) return 'Attachment is empty.';
    if (file.size > TASK_FILE_MAX_BYTES) return 'Attachment size must be at most 2 MB per file.';
    if (!expectedMime(file.name)) return FORMAT_ERROR;
    total += file.size;
  }
  return total > TASK_UPLOAD_MAX_BYTES ? TASK_UPLOAD_SIZE_MESSAGE : null;
}

export function validateTaskFile(name: string, bytes: Uint8Array) {
  const message = validateTaskSelection([{ name, size: bytes.length }]);
  if (message) return { ok: false, message } as const;
  const filename = sanitizeProjectFilename(name).replace(/[\u202a-\u202e\u2066-\u2069]/g, '');
  const mimeType = String.fromCharCode(...bytes.subarray(0, 5)) === '%PDF-'
    ? 'application/pdf'
    : detectProjectFileMime(bytes);
  if (!mimeType || expectedMime(filename) !== mimeType) {
    return { ok: false, message: FORMAT_ERROR } as const;
  }
  return { ok: true, filename, mimeType } as const;
}
