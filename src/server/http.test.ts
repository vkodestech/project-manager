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
  return new Request('http://localhost:3000/api/contoh?rahasia=1', {
    method,
    headers: { 'x-request-id': 'req-uji-1' },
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

describe('withApi — log metrik dasar', () => {
  it('mencatat api.request info dengan status, durasi, method, dan requestId', async () => {
    const res = await withApi(request(), async () => NextResponse.json({ ok: true }, { status: 201 }));
    expect(res.status).toBe(201);
    expect(res.headers.get('x-request-id')).toBe('req-uji-1');
    expect(res.headers.get('cache-control')).toContain('no-store');

    const logs = parseLogs(infoSpy);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      event: 'api.request',
      level: 'info',
      requestId: 'req-uji-1',
      method: 'POST',
      status: 201,
    });
    expect(typeof logs[0]?.durationMs).toBe('number');
    expect(JSON.stringify(logs[0])).not.toContain('rahasia=1');
  });

  it('mencatat api.request level warn untuk respons 4xx', async () => {
    const res = await withApi(request('GET'), async () =>
      NextResponse.json({ error: { code: 'TIDAK_ADA' } }, { status: 404 }),
    );
    expect(res.status).toBe(404);
    const logs = parseLogs(warnSpy);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ event: 'api.request', level: 'warn', status: 404, method: 'GET' });
  });

  it('galat tak tertangani → 500 generik + log api.unhandled_error dan api.request error', async () => {
    const res = await withApi(request('POST'), async () => {
      throw new Error('detail internal jangan bocor');
    });
    expect(res.status).toBe(500);
    const body = (await res.json()) as { error?: { code?: string; message?: string } };
    expect(body.error?.code).toBe('INTERNAL_ERROR');
    expect(body.error?.message).not.toContain('detail internal');

    const logs = parseLogs(errorSpy);
    expect(logs.map((entry) => entry.event)).toEqual(['api.unhandled_error', 'api.request']);
    expect(logs[1]).toMatchObject({ event: 'api.request', level: 'error', status: 500, requestId: 'req-uji-1' });
  });
});
