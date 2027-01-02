import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextResponse } from 'next/server';
import { withApi } from './http';

vi.mock('server-only', () => ({}));

type Logged = {
  timestamp?: string;
  level?: string;
  event?: string;
  requestId?: string;
  method?: string;
  status?: number;
  durationMs?: number;
  errorName?: string;
};

let infoSpy: ReturnType<typeof vi.spyOn>;
let warnSpy: ReturnType<typeof vi.spyOn>;
let errorSpy: ReturnType<typeof vi.spyOn>;

function parseLogs(spy: { mock: { calls: unknown[][] } }): Logged[] {
  return spy.mock.calls.map((call) => JSON.parse(String(call[0])) as Logged);
}

function request(method = 'POST'): Request {
  return new Request('http://localhost:3000/api/example?secret=1', {
    method,
    headers: { 'x-request-id': 'req-test-1' },
  });
}

beforeEach(() => {
  infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('withApi — base metric logging', () => {
  it('logs an info api.request with status, duration, method, and requestId', async () => {
    const res = await withApi(request(), async () => NextResponse.json({ ok: true }, { status: 201 }));
    expect(res.status).toBe(201);
    expect(res.headers.get('x-request-id')).toBe('req-test-1');
    expect(res.headers.get('cache-control')).toContain('no-store');

    const logs = parseLogs(infoSpy);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      event: 'api.request',
      level: 'info',
      requestId: 'req-test-1',
      method: 'POST',
      status: 201,
    });
    expect(typeof logs[0]?.durationMs).toBe('number');
    expect(JSON.stringify(logs[0])).not.toContain('secret=1');
  });

  it('logs api.request at warn level for 4xx responses', async () => {
    const res = await withApi(request('GET'), async () =>
      NextResponse.json({ error: { code: 'NOT_FOUND' } }, { status: 404 }),
    );
    expect(res.status).toBe(404);
    const logs = parseLogs(warnSpy);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ event: 'api.request', level: 'warn', status: 404, method: 'GET' });
  });

  it('unhandled error → generic 500 + api.unhandled_error log and error api.request', async () => {
    const res = await withApi(request('POST'), async () => {
      throw new Error('internal details must not leak');
    });
    expect(res.status).toBe(500);
    const body = (await res.json()) as { error?: { code?: string; message?: string } };
    expect(body.error?.code).toBe('INTERNAL_ERROR');
    expect(body.error?.message).not.toContain('internal details');

    const logs = parseLogs(errorSpy);
    expect(logs.map((entry) => entry.event)).toEqual(['api.unhandled_error', 'api.request']);
    expect(logs[1]).toMatchObject({ event: 'api.request', level: 'error', status: 500, requestId: 'req-test-1' });
  });
});
