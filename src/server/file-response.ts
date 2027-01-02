import 'server-only';
import { NextResponse } from 'next/server';

function contentDisposition(filename: string, download: boolean): string {
  const ascii = filename.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  const encoded = encodeURIComponent(filename).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `${download ? 'attachment' : 'inline'}; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

export function fileResponse(
  request: Request,
  file: { filename: string; mimeType: string; data: Uint8Array },
) {
  const download = !file.mimeType.startsWith('image/') || new URL(request.url).searchParams.get('download') === '1';
  return new NextResponse(Buffer.from(file.data), {
    headers: {
      'Content-Type': file.mimeType,
      'Content-Length': String(file.data.length),
      'Content-Disposition': contentDisposition(file.filename, download),
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
