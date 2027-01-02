import { expect, test } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  cleanupTestData,
  closeDb,
  createProject,
  createTask,
  createTeam,
  loginViaUi,
  registerUser,
  uniqueName,
  type ProjectRef,
  type SessionUser,
  type TaskRef,
  type TeamRef,
} from '../e2e/helpers';

const TASK_COUNT = 200;
const RUNS = 5;
const STATUSES = ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'] as const;
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;

function percentile(sorted: readonly number[], p: number): number {
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[index] ?? Number.NaN;
}

test.describe('Board performance with 200 tasks (PRD 11.3)', () => {
  test.setTimeout(240_000);

  const userIds: string[] = [];
  const teamIds: string[] = [];
  let admin: SessionUser;
  let team: TeamRef;
  let project: ProjectRef;
  let tasks: TaskRef[] = [];

  test.beforeAll(async () => {
    admin = await registerUser('Perf Admin');
    userIds.push(admin.id);
    team = await createTeam(admin.cookie, uniqueName('Perf Team'));
    teamIds.push(team.id);
    project = await createProject(admin.cookie, team.id, uniqueName('Perf Project'));

    const created: TaskRef[] = [];
    for (let i = 0; i < TASK_COUNT; i += 1) {
      created.push(
        await createTask(admin.cookie, team.id, project.id, `Performance task ${i + 1}`, {
          description: `Performance task description number ${i + 1}`,
          status: STATUSES[i % STATUSES.length],
          priority: PRIORITIES[i % PRIORITIES.length],
        }),
      );
    }
    tasks = created;
    expect(tasks).toHaveLength(TASK_COUNT);
  });

  test.afterAll(async () => {
    await cleanupTestData(teamIds, userIds);
    await closeDb();
  });

  test('5 Board navigation runs until cards are ready: p50 & p95 < 2 seconds on a production build', async ({
    page,
  }) => {
    await loginViaUi(page, admin.email);
    const lastTask = tasks[tasks.length - 1];
    if (!lastTask) throw new Error('performance tasks are not available');

    const boardUrl = `/board?project=${project.id}`;
    const runs: number[] = [];

    for (let run = 0; run < RUNS; run += 1) {
      const started = performance.now();
      await page.goto(boardUrl, { waitUntil: 'domcontentloaded' });
      await expect(page.locator(`#task-${lastTask.id}`)).toBeVisible();
      await expect
        .poll(async () => page.locator('.task-card').count(), { timeout: 10_000 })
        .toBe(TASK_COUNT);
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
          }),
      );
      const duration = Math.round(performance.now() - started);
      runs.push(duration);
      // Every run must render all cards and remain operable.
      await expect(page.locator('.task-card').first()).toBeVisible();
    }

    const sorted = [...runs].sort((a, b) => a - b);
    const p50 = percentile(sorted, 50);
    const p95 = percentile(sorted, 95);

    const report = {
      measuredAt: new Date().toISOString(),
      baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3100',
      build: 'production (next start)',
      taskCount: TASK_COUNT,
      runsMs: runs,
      p50Ms: p50,
      p95Ms: p95,
      thresholdP95Ms: 2000,
    };
    const outDir = path.join(process.cwd(), 'test-results');
    await mkdir(outDir, { recursive: true });
    await writeFile(
      path.join(outDir, 'perf-board-200.json'),
      `${JSON.stringify(report, null, 2)}\n`,
      'utf8',
    );
    console.log(`PERF_BOARD_200 ${JSON.stringify(report)}`);

    expect(p50, 'p50 Board 200 tasks').toBeLessThan(2000);
    expect(p95, 'p95 Board 200 tasks').toBeLessThan(2000);
  });
});
