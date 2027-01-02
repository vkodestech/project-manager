/**
 * Validate the redirect target after sign in/registration.
 * Only internal paths (starting with a single `/`) are allowed so the `next`
 * parameter cannot be used for open redirects. Sign-in/registration pages are
 * rejected to avoid loops.
 */
export function safeNextPath(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return null;
  if (/[\u0000-\u001f\u007f]/.test(value)) return null;
  try {
    const base = 'http://localhost';
    const url = new URL(value, base);
    if (url.origin !== base) return null;
    if (url.pathname === '/login' || url.pathname === '/register') return null;
    if (url.pathname.startsWith('/api/')) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

/** Take a single string value from Next.js searchParams (string or string[]). */
export function firstParam(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return typeof value === 'string' ? value : null;
}
