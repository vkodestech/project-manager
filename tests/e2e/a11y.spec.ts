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

test.describe('Audit aksesibilitas lintas tema & viewport (syarat rilis)', () => {
  test.setTimeout(240_000);

  const userIds: string[] = [];
  const teamIds: string[] = [];
  let admin: SessionUser;
  let team: TeamRef;
  let project: ProjectRef;
  let task: TaskRef;

  test.beforeAll(async () => {
    admin = await registerUser('Admin A11y');
    userIds.push(admin.id);
    team = await createTeam(admin.cookie, uniqueName('Tim A11y'));
    teamIds.push(team.id);
    project = await createProject(admin.cookie, team.id, uniqueName('Proyek A11y'), 'Deskripsi audit');
    task = await createTask(admin.cookie, team.id, project.id, uniqueName('Tugas A11y'), {
      description: 'Deskripsi tugas audit aksesibilitas',
      priority: 'HIGH',
    });
    const checklist = await api('POST', `/api/tasks/${task.id}/checklist`, {
      cookie: withTeam(admin.cookie, team.id),
      body: { content: 'Item checklist audit' },
    });
    expect(checklist.status).toBe(201);
    const comment = await api('POST', `/api/tasks/${task.id}/comments`, {
      cookie: withTeam(admin.cookie, team.id),
      body: { body: 'Komentar audit aksesibilitas' },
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
    await expectAxeClean(page, label);
    await expectMinTextSize(page, label);
    if (options.touch) await expectTouchTargets(page, label);
  }

  test('halaman aplikasi: axe 0, teks ≥12px, target ≥44px di 390px pada tema terang & gelap', async ({
    browser,
  }) => {
    const appPages = [
      { path: '/proyek', label: 'proyek' },
      { path: `/proyek/${project.id}`, label: 'detail proyek' },
      { path: `/board?proyek=${project.id}`, label: 'board' },
      { path: `/proyek/${project.id}/tugas/${task.id}`, label: 'detail tugas' },
      { path: '/anggota', label: 'anggota' },
    ];

    for (const theme of THEMES) {
      for (const viewport of VIEWPORTS) {
        const context = await browser.newContext({
          viewport: { width: viewport.width, height: viewport.height },
          colorScheme: theme,
        });
        await context.addCookies([{ name: 'vk-tema', value: theme, url: BASE_URL }]);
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

  test('halaman autentikasi: axe 0, teks ≥12px, target ≥44px di 390px pada tema terang & gelap', async ({
    browser,
  }) => {
    const authPages = [
      { path: '/masuk', label: 'masuk' },
      { path: '/daftar', label: 'daftar' },
      { path: '/lupa-kata-sandi', label: 'lupa kata sandi' },
    ];

    for (const theme of THEMES) {
      for (const viewport of VIEWPORTS) {
        const context = await browser.newContext({
          viewport: { width: viewport.width, height: viewport.height },
          colorScheme: theme,
        });
        await context.addCookies([{ name: 'vk-tema', value: theme, url: BASE_URL }]);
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
