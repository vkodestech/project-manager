import 'server-only';

/**
 * Log terstruktur JSON untuk request/error server.
 * Jangan pernah mengirim kata sandi, token, cookie, email, IP, atau nama ke
 * fungsi ini. Kunci yang tampak sensitif disaring sebagai pengaman tambahan.
 */

type LogLevel = 'info' | 'warn' | 'error';

const SENSITIVE_KEY_PATTERN = /password|passwd|token|secret|email|cookie|authorization|^(name|ip)$/i;
const MAX_VALUE_LENGTH = 160;

function sanitize(fields: Record<string, unknown>): Record<string, unknown> {
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) continue;
    if (value === undefined) continue;
    if (typeof value === 'string') {
      safe[key] = value.length > MAX_VALUE_LENGTH ? `${value.slice(0, MAX_VALUE_LENGTH)}…` : value;
    } else if (typeof value === 'number' || typeof value === 'boolean' || value === null) {
      safe[key] = value;
    } else {
      safe[key] = '[objek]';
    }
  }
  return safe;
}

export function logEvent(level: LogLevel, event: string, fields: Record<string, unknown> = {}): void {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    event,
    ...sanitize(fields),
  };
  const line = JSON.stringify(entry);
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.info(line);
}

export function errorCodeOf(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string' || typeof code === 'number') return String(code);
  }
  return undefined;
}

export function errorNameOf(error: unknown): string {
  if (error instanceof Error) return error.name;
  return 'UnknownError';
}
