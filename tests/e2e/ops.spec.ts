import { expect, test } from '@playwright/test';
import { api } from './helpers';

test.describe('Minimal observability (release requirement)', () => {
  test('GET /api/health checks the database and returns 200 without caching', async () => {
    const res = await api('GET', '/api/health');
    expect(res.status).toBe(200);
    const body = res.json as {
      status?: string;
      database?: string;
      timestamp?: string;
    } | null;
    expect(body?.status).toBe('ok');
    expect(body?.database).toBe('ok');
    expect(Number.isNaN(Date.parse(body?.timestamp ?? ''))).toBe(false);
    expect(res.headers.get('cache-control')).toContain('no-store');
    expect(res.text).not.toMatch(/postgres(ql)?:\/\/|password|secret|token/i);
  });
});
