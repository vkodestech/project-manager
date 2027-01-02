import { describe, expect, it } from 'vitest';
import {
  PROJECT_FILE_MAX_BYTES,
  PROJECT_FILE_TOO_LARGE_MESSAGE,
  PROJECT_FILE_UNSUPPORTED_MESSAGE,
  detectProjectFileMime,
  sanitizeProjectFilename,
  validateProjectFile,
} from './project-file';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const WEBP = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);

describe('detectProjectFileMime', () => {
  it('recognizes PNG, JPEG, and WebP from magic bytes', () => {
    expect(detectProjectFileMime(PNG)).toBe('image/png');
    expect(detectProjectFileMime(JPEG)).toBe('image/jpeg');
    expect(detectProjectFileMime(WEBP)).toBe('image/webp');
  });

  it('rejects text, SVG, and non-WebP RIFF files', () => {
    expect(detectProjectFileMime(new TextEncoder().encode('<svg></svg>'))).toBeNull();
    expect(detectProjectFileMime(new TextEncoder().encode('hello'))).toBeNull();
    expect(
      detectProjectFileMime(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x41, 0x56, 0x49, 0x20])),
    ).toBeNull();
  });
});

describe('validateProjectFile', () => {
  it('accepts valid images', () => {
    expect(validateProjectFile(PNG)).toEqual({ ok: true, mime: 'image/png' });
    expect(validateProjectFile(JPEG)).toEqual({ ok: true, mime: 'image/jpeg' });
    expect(validateProjectFile(WEBP)).toEqual({ ok: true, mime: 'image/webp' });
  });

  it('rejects empty files', () => {
    const result = validateProjectFile(new Uint8Array());
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('EMPTY');
  });

  it('rejects files exceeding the size limit', () => {
    const big = new Uint8Array(PROJECT_FILE_MAX_BYTES + 1);
    big.set(PNG);
    const result = validateProjectFile(big);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('TOO_LARGE');
      expect(result.message).toBe(PROJECT_FILE_TOO_LARGE_MESSAGE);
    }
  });

  it('rejects unsupported types', () => {
    const result = validateProjectFile(new TextEncoder().encode('<html></html>'));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('UNSUPPORTED_TYPE');
      expect(result.message).toBe(PROJECT_FILE_UNSUPPORTED_MESSAGE);
    }
  });
});

describe('sanitizeProjectFilename', () => {
  it('strips paths and unsafe characters', () => {
    expect(sanitizeProjectFilename('../../etc/passwd')).toBe('passwd');
    expect(sanitizeProjectFilename('C:\\photos\\design.png')).toBe('design.png');
    expect(sanitizeProjectFilename('report<script>"\n.png')).toBe('reportscript.png');
  });

  it('provides a fallback name when empty', () => {
    expect(sanitizeProjectFilename('   ')).toBe('image');
    expect(sanitizeProjectFilename('///')).toBe('image');
  });

  it('limits the name length while preserving the extension', () => {
    const long = `${'a'.repeat(300)}.png`;
    const result = sanitizeProjectFilename(long);
    expect(result.length).toBeLessThanOrEqual(200);
    expect(result.endsWith('.png')).toBe(true);
  });
});
