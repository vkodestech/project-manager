import 'server-only';
import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { errorCodeOf, errorNameOf, logEvent } from './logger';

export const NO_STORE = 'no-store, no-cache, must-revalidate, max-age=0';

const MAX_BODY_BYTES = 16 * 1024;
const IP_PATTERN = /^[0-9a-fA-F:.]{2,64}$/;

export function getRequestId(request: Request): string {
  const incoming = request.headers.get('x-request-id');
  if (incoming && incoming.length <= 64 && /^[A-Za-z0-9._-]+$/.test(incoming)) return incoming;
  return randomUUID();
}

export function getClientIp(request: Request): string {
  // Deployment behind a trusted reverse proxy: nginx fills X-Real-IP with the
  // client address and appends the client address to the right end of
  // X-Forwarded-For. Prefer X-Real-IP, then the rightmost XFF entry (not the
  // leftmost, which clients can spoof). Without a proxy, the result is
  // 'unknown' and the per-IP rate limit is lenient for local dev.
  const realIp = request.headers.get('x-real-ip')?.trim();
  const forwarded = request.headers.get('x-forwarded-for');
  const lastForwarded = forwarded
    ?.split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .at(-1);
  const candidate = realIp || lastForwarded;
  if (candidate && IP_PATTERN.test(candidate)) return candidate;
  return 'unknown';
}

/**
 * Origin-based CSRF protection for all API mutations.
 * Modern browser requests always include Origin (POST/PUT/PATCH/DELETE).
 * Requests without Origin are accepted only when Sec-Fetch-Site reports
 * same-origin. Foreign origins or "null" are always rejected.
 */
export function isSameOriginRequest(request: Request): boolean {
  const allowed = new Set<string>();
  const appUrl = process.env.APP_URL;
  if (appUrl) {
    try {
      allowed.add(new URL(appUrl).origin);
    } catch {
      // invalid APP_URL: ignore, the request origin is still used
    }
  }
  try {
    allowed.add(new URL(request.url).origin);
  } catch {
    // ignore
  }

  const origin = request.headers.get('origin');
  if (origin) {
    if (origin === 'null') return false;
    if (allowed.has(origin)) return true;
    // Behind a reverse proxy, request.url may have an internal origin (http).
    // Also compare against Host + X-Forwarded-Proto.
    const host = request.headers.get('host');
    if (host) {
      const proto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || 'https';
      if (`${proto}://${host}` === origin) return true;
      if (`https://${host}` === origin || `http://${host}` === origin) return true;
    }
    return false;
  }
  return request.headers.get('sec-fetch-site') === 'same-origin';
}

export interface JsonErrorOptions {
  readonly fields?: Record<string, string>;
  readonly headers?: Record<string, string>;
}

export function jsonOk<T>(data: T, status = 200, headers: Record<string, string> = {}): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: { 'Cache-Control': NO_STORE, ...headers },
  });
}

export function jsonError(
  status: number,
  code: string,
  message: string,
  options: JsonErrorOptions = {},
): NextResponse {
  const error: Record<string, unknown> = { code, message };
  if (options.fields && Object.keys(options.fields).length > 0) error.fields = options.fields;
  return NextResponse.json(
    { error },
    { status, headers: { 'Cache-Control': NO_STORE, ...options.headers } },
  );
}

export async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  const contentLength = request.headers.get('content-length');
  if (contentLength && Number(contentLength) > MAX_BODY_BYTES) return null;
  try {
    const body: unknown = await request.json();
    if (body === null || typeof body !== 'object' || Array.isArray(body)) return null;
    return body as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Route handler wrapper: correlation ID, no-store, log metrics, and a generic 500 error. */
export async function withApi(
  request: Request,
  handler: (context: { requestId: string }) => Promise<NextResponse>,
): Promise<NextResponse> {
  const requestId = getRequestId(request);
  const startedAt = performance.now();
  let status = 500;
  try {
    const response = await handler({ requestId });
    response.headers.set('Cache-Control', NO_STORE);
    response.headers.set('X-Request-Id', requestId);
    status = response.status;
    return response;
  } catch (error) {
    logEvent('error', 'api.unhandled_error', {
      requestId,
      errorName: errorNameOf(error),
      errorCode: errorCodeOf(error),
    });
    const response = jsonError(500, 'INTERNAL_ERROR', 'An error occurred on the server. Please try again.');
    response.headers.set('X-Request-Id', requestId);
    status = 500;
    return response;
  } finally {
    const durationMs = Math.max(0, Math.round(performance.now() - startedAt));
    const level = status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info';
    logEvent(level, 'api.request', {
      requestId,
      method: request.method,
      status,
      durationMs,
    });
  }
}

export function rejectCsrf(requestId: string): NextResponse {
  logEvent('warn', 'api.csrf_rejected', { requestId });
  return jsonError(403, 'CSRF_REJECTED', 'Request rejected because the request origin is invalid.');
}
