import { describe, expect, it } from 'vitest';
import { TASK_FILE_MAX_BYTES, validateTaskFile, validateTaskSelection } from './task-file';

const pdf = new TextEncoder().encode('%PDF-1.7\n%%EOF');
const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

describe('Task attachments', () => {
  it('detects format from content and preserves a safe filename', () => {
    expect(validateTaskFile('../résumé.PDF', pdf)).toMatchObject({
      ok: true, filename: 'résumé.PDF', mimeType: 'application/pdf',
    });
    expect(validateTaskFile('photo.png', png)).toMatchObject({ ok: true, mimeType: 'image/png' });
    expect(validateTaskFile('photo.jpg', new Uint8Array([255, 216, 255]))).toMatchObject({ ok: true });
  });

  it('rejects disguised formats, dangerous extensions, and empty files', () => {
    expect(validateTaskFile('photo.png', pdf).ok).toBe(false);
    expect(validateTaskFile('photo.png.exe', png).ok).toBe(false);
    expect(validateTaskFile('code.pdf', new TextEncoder().encode('<script>')).ok).toBe(false);
    expect(validateTaskFile('empty.pdf', new Uint8Array()).ok).toBe(false);
  });

  it('limits per-file size and total upload size', () => {
    const full = { name: 'image.webp', size: TASK_FILE_MAX_BYTES };
    expect(validateTaskSelection([full])).toBeNull();
    expect(validateTaskSelection([{ ...full, size: full.size + 1 }])).toMatch(/2 MB/);
    expect(validateTaskSelection([full, full])).toMatch(/3 MB/);
    expect(validateTaskSelection([{ name: 'script.js', size: 42 }])).toMatch(/PDF/);
  });
});
