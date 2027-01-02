import { describe, expect, it, vi } from 'vitest';
import { TASK_FILE_MAX_BYTES, TASK_UPLOAD_MAX_BYTES } from '@/domain/task-file';
import { readTaskBody } from './task-body';

vi.mock('server-only', () => ({}));

function request(body: BodyInit) {
  return new Request('http://localhost/api/tasks/1/files', { method: 'POST', body });
}

describe('Task and attachment body parsing', () => {
  it('accepts legacy JSON and multipart with multiple attachments', async () => {
    const task = { title: 'Review the report' };
    const json = JSON.stringify(task);
    expect(await readTaskBody(request(json))).toMatchObject({ ok: true, body: task, files: [] });
    const form = new FormData();
    form.set('task', json);
    form.append('file', new Blob(['%PDF-1.7']), 'report.pdf');
    form.append('file', new Blob([new Uint8Array([255, 216, 255])]), 'photo.jpeg');
    const result = await readTaskBody(request(form));
    expect(result).toMatchObject({
      ok: true, body: task, files: [{ mimeType: 'application/pdf' }, { mimeType: 'image/jpeg' }],
    });
  });

  it('rejects broken JSON, fake file parts, and disguised files', async () => {
    const form = new FormData();
    form.set('task', '{');
    expect(await readTaskBody(request(form))).toMatchObject({ ok: false, response: { status: 400 } });
    form.set('file', 'x');
    expect(await readTaskBody(request(form), true)).toMatchObject({ ok: false, response: { status: 422 } });
    form.set('file', new Blob(['<svg/>'], { type: 'image/png' }), 'photo.png');
    expect(await readTaskBody(request(form), true)).toMatchObject({ ok: false, response: { status: 422 } });
  });

  it('returns 413 when a file or a body without Content-Length exceeds the limit', async () => {
    for (const size of [TASK_FILE_MAX_BYTES + 1, TASK_UPLOAD_MAX_BYTES + 200_000]) {
      const form = new FormData();
      form.set('file', new Blob([new Uint8Array(size)]), 'large.pdf');
      const req = request(form);
      req.headers.delete('content-length');
      expect(await readTaskBody(req, true)).toMatchObject({ ok: false, response: { status: 413 } });
    }
  });
});
