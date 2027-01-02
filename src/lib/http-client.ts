export interface ApiErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly fields?: Record<string, string>;
}

export type PostResult<T> =
  | { readonly ok: true; readonly status: number; readonly data: T }
  | {
      readonly ok: false;
      readonly status: number;
      readonly error: ApiErrorBody;
      readonly retryAfterSeconds: number | null;
    };

/** Semantic alias for all methods (POST/PATCH/DELETE). */
export type ApiResult<T> = PostResult<T>;

const NETWORK_ERROR_MESSAGE =
  'Unable to connect to the server. Check your connection and try again.';

async function parseApiResponse<T>(response: Response): Promise<ApiResult<T>> {
  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (response.ok) {
    return { ok: true, status: response.status, data: data as T };
  }

  const retryAfterHeader = response.headers.get('retry-after');
  const retryAfterSeconds = retryAfterHeader ? Number.parseInt(retryAfterHeader, 10) : null;
  const errorBody =
    data !== null && typeof data === 'object' && 'error' in data
      ? ((data as { error?: ApiErrorBody }).error ?? {})
      : {};

  return {
    ok: false,
    status: response.status,
    error: errorBody,
    retryAfterSeconds:
      retryAfterSeconds !== null && Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : null,
  };
}

export async function requestJson<T>(
  method: 'POST' | 'PATCH' | 'DELETE',
  url: string,
  body?: unknown,
): Promise<ApiResult<T>> {
  // Let the browser set the multipart boundary for both POST and PATCH.
  const multipart = body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: multipart ? { Accept: 'application/json' } : { 'Content-Type': 'application/json', Accept: 'application/json' },
      credentials: 'same-origin',
      cache: 'no-store',
      body: method === 'DELETE' ? undefined : multipart ? body : JSON.stringify(body ?? {}),
    });
  } catch {
    return {
      ok: false,
      status: 0,
      error: { code: 'NETWORK_ERROR', message: NETWORK_ERROR_MESSAGE },
      retryAfterSeconds: null,
    };
  }

  return parseApiResponse<T>(response);
}

export function postFormData<T>(url: string, formData: FormData): Promise<ApiResult<T>> {
  return requestJson('POST', url, formData);
}

export function postJson<T>(url: string, body?: unknown): Promise<PostResult<T>> {
  return requestJson<T>('POST', url, body);
}

export function patchJson<T>(url: string, body?: unknown): Promise<ApiResult<T>> {
  return requestJson<T>('PATCH', url, body);
}

export function deleteJson<T>(url: string): Promise<ApiResult<T>> {
  return requestJson<T>('DELETE', url);
}

export function describeRetryAfter(seconds: number | null): string {
  if (seconds === null || seconds <= 0) return 'Please try again later.';
  if (seconds < 60) return `Please try again in ${seconds} seconds.`;
  const minutes = Math.ceil(seconds / 60);
  return `Please try again in ${minutes} minutes.`;
}
