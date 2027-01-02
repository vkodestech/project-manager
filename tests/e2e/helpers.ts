import { expect, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { Client } from 'pg';
import 'dotenv/config';

export const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
export const PASSWORD = 'Secret12345!';

export interface ApiResponse {
  readonly status: number;
  readonly json: unknown;
  readonly headers: Headers;
  readonly text: string;
}

export interface SessionUser {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly cookie: string;
}

export interface TeamRef {
  readonly id: string;
  readonly name: string;
}

export interface ProjectRef {
  readonly id: string;
  readonly name: string;
}

export interface TaskRef {
  readonly id: string;
  readonly title: string;
}

export interface ApiOptions {
  readonly cookie?: string;
  readonly body?: unknown;
  readonly origin?: string | null;
  readonly ip?: string;
}

export function uniqueIp(): string {
  const bytes = randomBytes(3);
  return `10.${String(bytes[0]).padStart(1, '0')}.${String(bytes[1]).padStart(1, '0')}.${String(bytes[2]).padStart(1, '0')}`;
}

export function uniqueName(prefix: string): string {
  return `${prefix} ${Date.now().toString(36)}-${randomBytes(2).toString('hex')}`;
}

export async function api(
  method: string,
  urlPath: string,
  options: ApiOptions = {},
): Promise<ApiResponse> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.cookie) headers.Cookie = options.cookie;
  if (options.ip) headers['X-Forwarded-For'] = options.ip;
  if (method !== 'GET' && method !== 'HEAD') {
    const origin = options.origin === undefined ? BASE_URL : options.origin;
    if (origin !== null) headers.Origin = origin;
  }
  const res = await fetch(BASE_URL + urlPath, {
    method,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    redirect: 'manual',
  });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = JSON.parse(text) as unknown;
  } catch {
    json = null;
  }
  return { status: res.status, json, headers: res.headers, text };
}

function sessionCookieOf(res: ApiResponse): string {
  const lines = res.headers.getSetCookie?.() ?? [];
  for (const line of lines) {
    const match = /^pm_session=([^;]*)/.exec(line);
    if (match) return `pm_session=${match[1] ?? ''}`;
  }
  throw new Error('pm_session cookie not found');
}

export function withTeam(sessionCookie: string, teamId: string): string {
  return `${sessionCookie}; pm_team=${teamId}`;
}

export function errorCode(response: ApiResponse): string | undefined {
  const body = response.json as { error?: { code?: string } } | null;
  return body?.error?.code;
}

export function uniqueEmail(prefix = 'e2e'): string {
  return `${prefix}-${randomBytes(5).toString('hex')}@example.com`;
}

export async function registerUser(name: string, email = uniqueEmail()): Promise<SessionUser> {
  const res = await api('POST', '/api/auth/register', {
    body: { name, email, password: PASSWORD },
    ip: uniqueIp(),
  });
  if (res.status !== 201) {
    throw new Error(`register failed: ${res.status} ${res.text.slice(0, 200)}`);
  }
  const body = res.json as { user?: { id?: string } } | null;
  const id = body?.user?.id;
  if (!id) throw new Error('register did not return a user id');
  return { id, email, name, cookie: sessionCookieOf(res) };
}

/**
 * Read the token from the development email outbox (`.mail-outbox` or MAIL_OUTBOX_DIR).
 * `kind` selects the URL pattern to look for: password reset or team invitation.
 */
export async function waitForOutboxToken(
  email: string,
  kind: 'reset' | 'invitation',
  previousToken?: string,
): Promise<string> {
  const dir = process.env.MAIL_OUTBOX_DIR || path.join(process.cwd(), '.mail-outbox');
  const pattern =
    kind === 'reset'
      ? /\/reset-password#token=([A-Za-z0-9_-]+)/
      : /\/invitation#token=([A-Za-z0-9_-]+)/;
  const deadline = Date.now() + 5_000;
  for (;;) {
    let files: string[] = [];
    try {
      files = (await readdir(dir)).filter((name) => name.endsWith('.json')).sort().reverse();
    } catch {
      files = [];
    }
    for (const file of files) {
      try {
        const raw = await readFile(path.join(dir, file), 'utf8');
        const mail = JSON.parse(raw) as { to?: string; text?: string; html?: string };
        const to = String(mail.to ?? '');
        if (!to.toLowerCase().includes(email.toLowerCase())) continue;
        const match = pattern.exec(`${mail.text ?? ''}\n${mail.html ?? ''}`);
        const found = match?.[1] ? decodeURIComponent(match[1]) : null;
        if (found && found !== previousToken) return found;
      } catch {
        // The file may still be being written or is not valid JSON; try the next file.
      }
    }
    if (Date.now() > deadline) {
      throw new Error(`${kind} token for ${email} not found in ${dir}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

export async function createTeam(cookie: string, name: string): Promise<TeamRef> {
  const res = await api('POST', '/api/teams', { cookie, body: { name }, ip: uniqueIp() });
  if (res.status !== 201) {
    throw new Error(`create team failed: ${res.status} ${res.text.slice(0, 200)}`);
  }
  const team = (res.json as { team?: TeamRef } | null)?.team;
  if (!team?.id) throw new Error('team was not returned');
  return team;
}

export async function createProject(
  cookie: string,
  teamId: string,
  name: string,
  description?: string,
): Promise<ProjectRef> {
  const res = await api('POST', '/api/projects', {
    cookie: withTeam(cookie, teamId),
    body: description ? { name, description } : { name },
    ip: uniqueIp(),
  });
  if (res.status !== 201) {
    throw new Error(`create project failed: ${res.status} ${res.text.slice(0, 200)}`);
  }
  const project = (res.json as { project?: ProjectRef } | null)?.project;
  if (!project?.id) throw new Error('project was not returned');
  return project;
}

export async function createTask(
  cookie: string,
  teamId: string,
  projectId: string,
  title: string,
  extra: Record<string, unknown> = {},
): Promise<TaskRef> {
  const res = await api('POST', `/api/projects/${projectId}/tasks`, {
    cookie: withTeam(cookie, teamId),
    body: { title, ...extra },
    ip: uniqueIp(),
  });
  if (res.status !== 201) {
    throw new Error(`create task failed: ${res.status} ${res.text.slice(0, 200)}`);
  }
  const task = (res.json as { task?: TaskRef } | null)?.task;
  if (!task?.id) throw new Error('task was not returned');
  return task;
}

export async function createChecklistItem(
  cookie: string,
  teamId: string,
  taskId: string,
  content: string,
): Promise<string> {
  const res = await api('POST', `/api/tasks/${taskId}/checklist`, {
    cookie: withTeam(cookie, teamId),
    body: { content },
    ip: uniqueIp(),
  });
  if (res.status !== 201) {
    throw new Error(`add checklist item failed: ${res.status} ${res.text.slice(0, 200)}`);
  }
  const items = (res.json as { items?: Array<{ id: string }> } | null)?.items;
  const id = items?.[items.length - 1]?.id;
  if (!id) throw new Error('checklist item was not returned');
  return id;
}

export async function createComment(
  cookie: string,
  teamId: string,
  taskId: string,
  body: string,
): Promise<string> {
  const res = await api('POST', `/api/tasks/${taskId}/comments`, {
    cookie: withTeam(cookie, teamId),
    body: { body },
    ip: uniqueIp(),
  });
  if (res.status !== 201) {
    throw new Error(`add comment failed: ${res.status} ${res.text.slice(0, 200)}`);
  }
  const comment = (res.json as { comment?: { id: string } } | null)?.comment;
  if (!comment?.id) throw new Error('comment was not returned');
  return comment.id;
}

let db: Client | null = null;

async function getDb(): Promise<Client> {
  if (!db) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL is required for E2E');
    db = new Client({ connectionString });
    await db.connect();
  }
  return db;
}

export async function closeDb(): Promise<void> {
  if (db) {
    await db.end();
    db = null;
  }
}

export async function addMembership(
  teamId: string,
  userId: string,
  role: 'ADMIN' | 'MEMBER' = 'MEMBER',
): Promise<void> {
  const client = await getDb();
  await client.query(
    'INSERT INTO "TeamMembership" ("teamId", "userId", "role") VALUES ($1, $2, $3)',
    [teamId, userId, role],
  );
}

export async function cleanupTestData(
  teamIds: readonly string[],
  userIds: readonly string[],
): Promise<void> {
  const client = await getDb();
  if (teamIds.length > 0) {
    await client.query('DELETE FROM "Team" WHERE id = ANY($1::text[])', [teamIds]);
  }
  if (userIds.length > 0) {
    await client.query('DELETE FROM "User" WHERE id = ANY($1::text[])', [userIds]);
  }
}

export async function loginUser(
  email: string,
  password: string = PASSWORD,
  ip: string = uniqueIp(),
): Promise<SessionUser> {
  const res = await api('POST', '/api/auth/login', { body: { email, password }, ip });
  if (res.status !== 200) {
    throw new Error(`login failed: ${res.status} ${res.text.slice(0, 200)}`);
  }
  const body = res.json as { user?: { id?: string; name?: string } } | null;
  return {
    id: body?.user?.id ?? '',
    email,
    name: body?.user?.name ?? '',
    cookie: sessionCookieOf(res),
  };
}

export async function cleanupUsersByEmail(emails: readonly string[]): Promise<void> {
  if (emails.length === 0) return;
  const client = await getDb();
  await client.query('DELETE FROM "User" WHERE email = ANY($1::text[])', [emails]);
}

export async function expirePasswordResetTokens(userId: string): Promise<void> {
  const client = await getDb();
  await client.query(
    `UPDATE "PasswordResetToken" SET "expiresAt" = now() - interval '1 minute' WHERE "userId" = $1`,
    [userId],
  );
}

export async function taskChildCounts(
  taskId: string,
): Promise<{ checklist: number; comments: number; files: number }> {
  const client = await getDb();
  const checklist = await client.query(
    'SELECT count(*)::int AS n FROM "ChecklistItem" WHERE "taskId" = $1',
    [taskId],
  );
  const comments = await client.query(
    'SELECT count(*)::int AS n FROM "Comment" WHERE "taskId" = $1',
    [taskId],
  );
  const files = await client.query('SELECT count(*)::int AS n FROM "TaskFile" WHERE "taskId" = $1', [taskId]);
  return { checklist: checklist.rows[0].n, comments: comments.rows[0].n, files: files.rows[0].n };
}

export async function expireInvitationsByEmail(email: string): Promise<void> {
  const client = await getDb();
  await client.query(
    `UPDATE "TeamInvitation" SET "expiresAt" = now() - interval '1 minute' WHERE email = $1 AND "acceptedAt" IS NULL AND "revokedAt" IS NULL`,
    [email],
  );
}

export async function loginViaUi(page: Page, email: string, password: string = PASSWORD): Promise<void> {
  await page.goto('/login');
  await page.fill('#login-email', email);
  await page.fill('#login-password', password);
  await page.getByRole('button', { name: /^Sign in$/ }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
  await page.waitForSelector('h1');
}

let axeSourceCache: string | null = null;

async function axeSource(): Promise<string> {
  if (!axeSourceCache) {
    axeSourceCache = await readFile(
      path.join(process.cwd(), 'node_modules', 'axe-core', 'axe.min.js'),
      'utf8',
    );
  }
  return axeSourceCache;
}

interface AxeViolation {
  readonly id: string;
  readonly impact: string | null;
  readonly nodes: ReadonlyArray<{ readonly target: unknown }>;
}

declare global {
  interface Window {
    axe: {
      run: (
        context: Document,
        options: unknown,
      ) => Promise<{ violations: AxeViolation[] }>;
    };
  }
}

export async function expectAxeClean(page: Page, label = 'page'): Promise<void> {
  await page.waitForTimeout(300);
  await page.addScriptTag({ content: await axeSource() });
  const result = await page.evaluate(async () =>
    window.axe.run(document, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
      },
    }),
  );
  expect(
    result.violations,
    `Axe violations on ${label}: ${JSON.stringify(
      result.violations.map((v) => ({ id: v.id, impact: v.impact, target: v.nodes[0]?.target })),
    )}`,
  ).toEqual([]);
}

export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow, 'horizontal overflow of page').toBeLessThanOrEqual(1);
}

export async function expectMinTextSize(page: Page, label = 'page'): Promise<void> {
  const tiny = await page.evaluate(() => {
    const out: string[] = [];
    const skipped = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'OPTION', 'TITLE']);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const text = node.textContent?.trim();
      if (!text) continue;
      const el = node.parentElement;
      if (!el || skipped.has(el.tagName)) continue;
      if (el.closest('[aria-hidden="true"]')) continue;
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden' || style.display === 'none') continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;
      const size = Number.parseFloat(style.fontSize);
      if (size < 11.95) {
        const cls = typeof el.className === 'string' ? el.className.split(' ')[0] : '';
        out.push(`${el.tagName}${cls ? `.${cls}` : ''}:${size}px "${text.slice(0, 24)}"`);
      }
    }
    for (const el of document.querySelectorAll('input:not([type="hidden"]), textarea, select')) {
      if (!(el instanceof HTMLElement)) continue;
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden' || style.display === 'none') continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;
      const size = Number.parseFloat(style.fontSize);
      if (size < 11.95) {
        out.push(`${el.tagName}:${size}px`);
      }
    }
    return [...new Set(out)].slice(0, 12);
  });
  expect(tiny, `text < 12px on ${label}`).toEqual([]);
}

export async function expectTouchTargets(page: Page, label = 'page'): Promise<void> {
  const small = await page.evaluate(() => {
    const out: string[] = [];
    const selector = [
      'button',
      'a',
      'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"])',
      'select',
      'textarea',
      '[role="button"]',
      '[role="checkbox"]',
      'label.checklist-check',
    ].join(',');
    for (const el of document.querySelectorAll(selector)) {
      if (!(el instanceof HTMLElement)) continue;
      if (el.closest('[hidden], [inert], dialog:not([open]), .skip-link, .skip-link')) continue;
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden' || style.display === 'none') continue;
      // Inline links inside paragraphs/text are not non-inline touch targets.
      if (el.tagName === 'A' && style.display === 'inline') continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.width < 43.5 || rect.height < 43.5) {
        const name = (
          el.getAttribute('aria-label') ??
          el.textContent ??
          el.getAttribute('name') ??
          el.tagName
        )
          .trim()
          .replace(/\s+/g, ' ')
          .slice(0, 32);
        out.push(`${name}:${Math.round(rect.width)}x${Math.round(rect.height)}`);
      }
    }
    return out.slice(0, 12);
  });
  expect(small, `touch target < 44px on ${label}`).toEqual([]);
}
