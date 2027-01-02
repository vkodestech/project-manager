import { expect, test, type Page } from '@playwright/test';
import {
  BASE_URL,
  api,
  cleanupTestData,
  closeDb,
  createProject,
  createTask,
  createTeam,
  expectAxeClean,
  expectMinTextSize,
  expectNoHorizontalOverflow,
  expectTouchTargets,
  loginViaUi,
  registerUser,
  uniqueName,
  withTeam,
  type ProjectRef,
  type SessionUser,
  type TaskRef,
  type TeamRef,
} from './helpers';

const VIEWPORTS = [
  { name: '390', width: 390, height: 844 },
  { name: '1280', width: 1280, height: 900 },
] as const;

const THEMES = ['light', 'dark'] as const;

test.describe('Accessibility audit across themes & viewports (release requirement)', () => {
  test.setTimeout(240_000);

  const userIds: string[] = [];
  const teamIds: string[] = [];
  let admin: SessionUser;
  let team: TeamRef;
  let project: ProjectRef;
  let task: TaskRef;

  test.beforeAll(async () => {
    admin = await registerUser('A11y Admin');
    userIds.push(admin.id);
    team = await createTeam(admin.cookie, uniqueName('A11y Team'));
    teamIds.push(team.id);
    project = await createProject(admin.cookie, team.id, uniqueName('A11y Project'), 'Audit description');
    await createProject(admin.cookie, team.id, 'P'.repeat(72));
    task = await createTask(admin.cookie, team.id, project.id, uniqueName('A11y Task'), {
      description: 'Accessibility audit task description',
      priority: 'HIGH',
    });
    const checklist = await api('POST', `/api/tasks/${task.id}/checklist`, {
      cookie: withTeam(admin.cookie, team.id),
      body: { content: 'Audit checklist item' },
    });
    expect(checklist.status).toBe(201);
    const comment = await api('POST', `/api/tasks/${task.id}/comments`, {
      cookie: withTeam(admin.cookie, team.id),
      body: { body: 'Accessibility audit comment' },
    });
    expect(comment.status).toBe(201);
  });

  test.afterAll(async () => {
    await cleanupTestData(teamIds, userIds);
    await closeDb();
  });

  async function audit(
    page: Page,
    label: string,
    options: { readonly touch: boolean },
  ): Promise<void> {
    await expect(page.locator('h1').first()).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await expectAxeClean(page, label);
    await expectMinTextSize(page, label);
    if (options.touch) await expectTouchTargets(page, label);
  }

  test('responsive layout: navigation, Board and comment form', async ({ page }) => {
    await loginViaUi(page, admin.email);
    await page.goto(`/board?project=${project.id}`);
    const board = page.getByRole('region', { name: `Project board ${project.name}` });
    await expect(board).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 375, 390, 430, 760, 761, 960, 961, 1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: 675 });
      await expectNoHorizontalOverflow(page);
      if (width <= 960) {
        const distance = await page.locator('.topbar').evaluate((header) => {
          const logo = header.querySelector('.topbar-logo')!.getBoundingClientRect();
          const search = header.querySelector('.search-mobile')!.getBoundingClientRect();
          return search.left - logo.right;
        });
        expect.soft(distance, `logo and search at ${width}px`).toBeGreaterThanOrEqual(0);
      }
      const overflow = await board.evaluate((el) => el.scrollWidth - el.clientWidth);
      if (width >= 1280) expect.soft(overflow, `four columns at ${width}px`).toBe(0);
      if (width <= 760) expect.soft(overflow, `internal scroll at ${width}px`).toBeGreaterThan(0);
    }

    await page.setViewportSize({ width: 320, height: 568 });
    await page.getByRole('button', { name: 'Add task', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Add task' });
    await expect(dialog).toBeVisible();
    const fields = dialog.locator('.form-grid-2 .form-field');
    const stacked = await fields.evaluateAll(([priority, date]) => {
      if (!priority || !date) return false;
      return date.getBoundingClientRect().top >= priority.getBoundingClientRect().bottom;
    });
    expect(stacked, 'due date below priority on narrow screens').toBe(true);
    const submit = dialog.getByRole('button', { name: 'Add task' });
    await submit.scrollIntoViewIfNeeded();
    await expect(submit).toBeInViewport({ ratio: 0.99 });
    await page.keyboard.press('Escape');

    await page.goto(`/projects/${project.id}/tasks/${task.id}`);
    await expect(page.locator('h1')).toHaveText(task.title);
    const gap = await page.locator('.comment-form-footer').evaluate((footer) => {
      const hint = footer.querySelector('.form-hint')!;
      const text = document.createRange();
      text.selectNodeContents(hint);
      return footer.querySelector('button')!.getBoundingClientRect().top - text.getBoundingClientRect().bottom;
    });
    expect.soft(gap, 'gap between hint and send button').toBeLessThan(24);
    await page.goto('/projects');
    await page.getByRole('link', { name: 'P'.repeat(72) }).click();
    await expect(page.locator('h1')).toHaveText('P'.repeat(72));
    await expectNoHorizontalOverflow(page);
  });

  test('app page: axe 0, text ≥12px, targets ≥44px at 390px in light & dark themes', async ({
    browser,
  }) => {
    const appPages = [
      { path: '/projects', label: 'projects' },
      { path: `/projects/${project.id}`, label: 'project details' },
      { path: `/board?project=${project.id}`, label: 'board' },
      { path: `/projects/${project.id}/tasks/${task.id}`, label: 'task details' },
      { path: '/members', label: 'members' },
      { path: '/workspace', label: 'workspace settings' },
      { path: '/profile', label: 'profile' },
    ];

    for (const theme of THEMES) {
      for (const viewport of VIEWPORTS) {
        const context = await browser.newContext({
          viewport: { width: viewport.width, height: viewport.height },
          colorScheme: theme,
        });
        await context.addCookies([{ name: 'vk-theme', value: theme, url: BASE_URL }]);
        const page = await context.newPage();
        try {
          await loginViaUi(page, admin.email);
          for (const item of appPages) {
            await page.goto(item.path);
            await audit(page, `${item.label} ${theme} ${viewport.name}px`, {
              touch: viewport.width <= 760,
            });
          }
        } finally {
          await context.close();
        }
      }
    }
  });

  test('auth page: axe 0, text ≥12px, targets ≥44px at 390px in light & dark themes', async ({
    browser,
  }) => {
    const authPages = [
      { path: '/login', label: 'sign in' },
      { path: '/register', label: 'register' },
      { path: '/forgot-password', label: 'forgot password' },
    ];

    for (const theme of THEMES) {
      for (const viewport of VIEWPORTS) {
        const context = await browser.newContext({
          viewport: { width: viewport.width, height: viewport.height },
          colorScheme: theme,
        });
        await context.addCookies([{ name: 'vk-theme', value: theme, url: BASE_URL }]);
        const page = await context.newPage();
        try {
          for (const item of authPages) {
            await page.goto(item.path);
            await audit(page, `${item.label} ${theme} ${viewport.name}px`, {
              touch: viewport.width <= 760,
            });
          }
        } finally {
          await context.close();
        }
      }
    }
  });
});
