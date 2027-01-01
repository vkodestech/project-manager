import { randomUUID } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';

/**
 * Proxy (pengganti middleware di Next.js 16).
 *
 * - Pemeriksaan sesi di sini hanya optimistis (ada/tidaknya cookie) untuk
 *   mengalihkan pengguna tanpa cookie ke /masuk. Validasi sesi sesungguhnya
 *   (hash token + revokedAt + expiresAt) tetap dilakukan di server component
 *   / route handler lewat src/server/auth.ts.
 * - Menambahkan X-Request-Id dan Cache-Control: no-store untuk halaman agar
 *   tombol Back setelah keluar tidak menampilkan data terautentikasi dari cache.
 */

const SESSION_COOKIE_NAME = 'pm_session';

const PUBLIC_PATHS = [
  '/masuk',
  '/daftar',
  '/lupa-kata-sandi',
  '/atur-ulang-kata-sandi',
  '/undangan',
] as const;

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const hasSessionCookie = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value);

  if (!hasSessionCookie && !isPublicPath(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = '/masuk';
    url.search = '';
    const redirectResponse = NextResponse.redirect(url);
    redirectResponse.headers.set('Cache-Control', 'no-store');
    return redirectResponse;
  }

  const incomingId = request.headers.get('x-request-id');
  const requestId =
    incomingId && incomingId.length <= 64 && /^[A-Za-z0-9._-]+$/.test(incomingId)
      ? incomingId
      : randomUUID();

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-request-id', requestId);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('x-request-id', requestId);
  response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  return response;
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt|xml)$).*)',
  ],
};
