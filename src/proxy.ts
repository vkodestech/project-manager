import { randomUUID } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';

/**
 * Proxy (replacement for middleware in Next.js 16).
 *
 * - Session checks here are optimistic only (presence/absence of a cookie) to
 *   redirect users without a cookie to /login. Actual session validation
 *   (token hash + revokedAt + expiresAt) is still performed in server components
 *   / route handlers via src/server/auth.ts.
 * - Adds X-Request-Id and Cache-Control: no-store for pages so that the Back
 *   button after signing out does not show authenticated data from cache.
 */

const SESSION_COOKIE_NAME = 'pm_session';

const PUBLIC_PATHS = [
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/invitation',
] as const;

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const hasSessionCookie = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value);

  if (!hasSessionCookie && !isPublicPath(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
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
