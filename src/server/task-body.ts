import 'server-only';
import {
  TASK_FILE_MAX_BYTES, TASK_UPLOAD_MAX_BYTES, TASK_UPLOAD_SIZE_MESSAGE,
  validateTaskFile, validateTaskSelection,
} from '@/domain/task-file';
import { jsonError, readJsonBody } from './http';
import type { TaskFileInput } from './task-files';

export function taskFileError(message: string, tooLarge = false) {
  return jsonError(tooLarge ? 413 : 422, tooLarge ? 'PAYLOAD_TOO_LARGE' : 'VALIDATION_ERROR',
    message, { fields: { file: message } });
}

const invalid = () => ({ ok: false, response: jsonError(400, 'INVALID_BODY', 'Invalid request.') } as const);
const multipartLimit = TASK_UPLOAD_MAX_BYTES + 128 * 1024;

/** JSON is still supported. Multipart carries JSON in `task` and one or more `file` entries. */
export async function readTaskBody(request: Request, filesOnly = false) {
  const contentType = request.headers.get('content-type') ?? '';
  const files: TaskFileInput[] = [];
  if (!/^multipart\/form-data\s*;/i.test(contentType)) {
    if (filesOnly) return invalid();
    const body = await readJsonBody(request);
    return body ? { ok: true, body, files } as const : invalid();
  }

  if (!request.body) return invalid();
  const tooLarge = () => ({ ok: false, response: taskFileError(TASK_UPLOAD_SIZE_MESSAGE, true) } as const);
  if (Number(request.headers.get('content-length')) > multipartLimit) return tooLarge();
  // Also limit requests without Content-Length before the parser buffers the whole body.
  let size = 0;
  let form: FormData;
  let body: Record<string, unknown> = {};
  try {
    // Let the server manage the rest of the request when the limit is reached.
    // Canceling the multipart stream mid-Blob read can trigger ERR_INVALID_STATE.
    const bounded = request.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        size += chunk.byteLength;
        if (size > multipartLimit) controller.error(new Error('PAYLOAD_TOO_LARGE'));
        else controller.enqueue(chunk);
      },
    }), { preventCancel: true });
    form = await new Response(bounded, { headers: { 'Content-Type': contentType } }).formData();
    if (!filesOnly) {
      const raw = form.get('task');
      if (typeof raw !== 'string' || Buffer.byteLength(raw) > 16 * 1024) return invalid();
      body = JSON.parse(raw);
      if (!body || typeof body !== 'object' || Array.isArray(body)) return invalid();
    }
  } catch {
    return size > multipartLimit ? tooLarge() : invalid();
  }
  const entries = form.getAll('file');
  const uploads = entries.filter((entry) => typeof entry !== 'string');
  if (!uploads.length || entries.length !== uploads.length) {
    return { ok: false, response: taskFileError('Select an attachment to upload.') } as const;
  }
  const message = validateTaskSelection(uploads);
  if (message) {
    const oversized = uploads.some((file) => file.size > TASK_FILE_MAX_BYTES) || message === TASK_UPLOAD_SIZE_MESSAGE;
    return { ok: false, response: taskFileError(message, oversized) } as const;
  }
  for (const file of uploads) {
    const data = new Uint8Array(await file.arrayBuffer());
    const parsed = validateTaskFile(file.name, data);
    if (!parsed.ok) return { ok: false, response: taskFileError(parsed.message) } as const;
    files.push({ filename: parsed.filename, mimeType: parsed.mimeType, size: data.length, data });
  }
  return { ok: true, body, files } as const;
}
