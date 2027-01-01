import { expect, test } from '@playwright/test';
import {
  addMembership,
  api,
  cleanupTestData,
  closeDb,
  createProject,
  createTask,
  createTeam,
  errorCode,
  expectAxeClean,
  loginViaUi,
  registerUser,
  uniqueName,
  withTeam,
  type SessionUser,
  type TeamRef,
} from './helpers';

test.describe('Kelola proyek (F3)', () => {
  const userIds: string[] = [];
  const teamIds: string[] = [];
  let admin: SessionUser;
  let member: SessionUser;
  let team: TeamRef;

  test.beforeAll(async () => {
    admin = await registerUser('Admin Proyek');
    member = await registerUser('Member Proyek');
    userIds.push(admin.id, member.id);
    team = await createTeam(admin.cookie, uniqueName('Tim Proyek'));
    teamIds.push(team.id);
    await addMembership(team.id, member.id, 'MEMBER');
  });

  test.afterAll(async () => {
    await cleanupTestData(teamIds, userIds);
    await closeDb();
  });

  test('API: buat/ubah proyek — ADMIN saja, validasi 422, nama unik case-insensitive 409', async () => {
    const adminSession = withTeam(admin.cookie, team.id);
    const memberSession = withTeam(member.cookie, team.id);
    const name = uniqueName('Proyek Validasi');

    const forbidden = await api('POST', '/api/projects', {
      cookie: memberSession,
      body: { name },
    });
    expect(forbidden.status).toBe(403);
    expect(errorCode(forbidden)).toBe('FORBIDDEN');

    const empty = await api('POST', '/api/projects', {
      cookie: adminSession,
      body: { name: '   ' },
    });
    expect(empty.status).toBe(422);
    expect(errorCode(empty)).toBe('VALIDATION_ERROR');
    expect(
      (empty.json as { error?: { fields?: Record<string, string> } }).error?.fields?.name,
    ).toBeTruthy();

    const tooLong = await api('POST', '/api/projects', {
      cookie: adminSession,
      body: { name: 'x'.repeat(161) },
    });
    expect(tooLong.status).toBe(422);
    expect(errorCode(tooLong)).toBe('VALIDATION_ERROR');

    const created = await api('POST', '/api/projects', {
      cookie: adminSession,
      body: { name, description: 'Deskripsi awal' },
    });
    expect(created.status).toBe(201);
    const project = (created.json as { project: { id: string; name: string } }).project;
    expect(project.name).toBe(name);

    const duplicate = await api('POST', '/api/projects', {
      cookie: adminSession,
      body: { name: name.toUpperCase() },
    });
    expect(duplicate.status).toBe(409);
    expect(errorCode(duplicate)).toBe('PROJECT_NAME_TAKEN');

    const memberPatch = await api('PATCH', `/api/projects/${project.id}`, {
      cookie: memberSession,
      body: { name: uniqueName('Diubah Member') },
    });
    expect(memberPatch.status).toBe(403);
    expect(errorCode(memberPatch)).toBe('FORBIDDEN');

    const renamed = uniqueName('Proyek Ganti Nama');
    const patch = await api('PATCH', `/api/projects/${project.id}`, {
      cookie: adminSession,
      body: { name: renamed, description: 'Deskripsi baru' },
    });
    expect(patch.status).toBe(200);
    expect((patch.json as { project: { name: string; description: string } }).project.name).toBe(
      renamed,
    );

    const renamedAgain = uniqueName('Proyek Lain Unik');
    const patchAgain = await api('PATCH', `/api/projects/${project.id}`, {
      cookie: adminSession,
      body: { name: renamedAgain },
    });
    expect(patchAgain.status).toBe(200);
    const second = await createProject(admin.cookie, team.id, uniqueName('Proyek Kedua'));
    const conflict = await api('PATCH', `/api/projects/${project.id}`, {
      cookie: adminSession,
      body: { name: second.name.toUpperCase() },
    });
    expect(conflict.status).toBe(409);
    expect(errorCode(conflict)).toBe('PROJECT_NAME_TAKEN');

    const patchEmpty = await api('PATCH', `/api/projects/${project.id}`, {
      cookie: adminSession,
      body: { name: '' },
    });
    expect(patchEmpty.status).toBe(422);
    expect(errorCode(patchEmpty)).toBe('VALIDATION_ERROR');
  });

  test('API: daftar proyek memuat jumlah tugas & progres; arsip/pulihkan sesuai peran', async () => {
    const adminSession = withTeam(admin.cookie, team.id);
    const memberSession = withTeam(member.cookie, team.id);

    const project = await createProject(admin.cookie, team.id, uniqueName('Proyek Progres'));
    const t1 = await createTask(admin.cookie, team.id, project.id, uniqueName('Selesai Satu'));
    await createTask(admin.cookie, team.id, project.id, uniqueName('Belum Selesai'));

    const board = await api('GET', `/api/projects/${project.id}/tasks`, { cookie: adminSession });
    expect(board.status).toBe(200);
    const boardTasks = (board.json as { tasks: Array<{ id: string; version: number }> }).tasks;
    const target = boardTasks.find((t) => t.id === t1.id);
    expect(target).toBeTruthy();
    const moved = await api('POST', `/api/tasks/${t1.id}/pindah`, {
      cookie: adminSession,
      body: { status: 'DONE', position: 0, version: target?.version },
    });
    expect(moved.status).toBe(200);

    const list = await api('GET', '/api/projects', { cookie: adminSession });
    expect(list.status).toBe(200);
    const items = (
      list.json as {
        projects: Array<{
          id: string;
          taskTotal: number;
          taskDone: number;
          progress: { total: number; done: number; percent: number | null; label: string };
        }>;
      }
    ).projects;
    const found = items.find((p) => p.id === project.id);
    expect(found?.taskTotal).toBe(2);
    expect(found?.taskDone).toBe(1);
    expect(found?.progress).toEqual({ total: 2, done: 1, percent: 50, label: '50%' });

    const emptyProject = await createProject(admin.cookie, team.id, uniqueName('Proyek Kosong'));
    const list2 = await api('GET', '/api/projects', { cookie: adminSession });
    const emptyItem = (
      list2.json as {
        projects: Array<{
          id: string;
          taskTotal: number;
          taskDone: number;
          progress: { total: number; done: number; percent: number | null; label: string };
        }>;
      }
    ).projects.find((p) => p.id === emptyProject.id);
    expect(emptyItem?.taskTotal).toBe(0);
    expect(emptyItem?.progress).toEqual({
      total: 0,
      done: 0,
      percent: null,
      label: 'Belum ada tugas',
    });

    const memberArchive = await api('POST', `/api/projects/${project.id}/arsip`, {
      cookie: memberSession,
      body: {},
    });
    expect(memberArchive.status).toBe(403);
    expect(errorCode(memberArchive)).toBe('FORBIDDEN');

    const archive = await api('POST', `/api/projects/${project.id}/arsip`, {
      cookie: adminSession,
      body: {},
    });
    expect(archive.status).toBe(200);

    const memberDetail = await api('GET', `/api/projects/${project.id}`, { cookie: memberSession });
    expect(memberDetail.status).toBe(404);

    const memberList = await api('GET', '/api/projects', { cookie: memberSession });
    expect(memberList.status).toBe(200);
    expect(memberList.text).not.toContain(project.name);

    const memberArchiveList = await api('GET', '/api/projects?arsip=1', { cookie: memberSession });
    expect(memberArchiveList.status).toBe(403);
    expect(errorCode(memberArchiveList)).toBe('FORBIDDEN');

    const adminArchiveList = await api('GET', '/api/projects?arsip=1', { cookie: adminSession });
    expect(adminArchiveList.status).toBe(200);
    const archived = (
      adminArchiveList.json as { projects: Array<{ id: string; archivedAt: string | null }> }
    ).projects.find((p) => p.id === project.id);
    expect(archived?.archivedAt).toBeTruthy();

    const archivedPatch = await api('PATCH', `/api/projects/${project.id}`, {
      cookie: adminSession,
      body: { name: uniqueName('Ubah Arsip') },
    });
    expect(archivedPatch.status).toBe(409);
    expect(errorCode(archivedPatch)).toBe('PROJECT_ARCHIVED');

    const memberRestore = await api('POST', `/api/projects/${project.id}/pulihkan`, {
      cookie: memberSession,
      body: {},
    });
    expect(memberRestore.status).toBe(404);

    const restore = await api('POST', `/api/projects/${project.id}/pulihkan`, {
      cookie: adminSession,
      body: {},
    });
    expect(restore.status).toBe(200);
    const memberDetailAgain = await api('GET', `/api/projects/${project.id}`, {
      cookie: memberSession,
    });
    expect(memberDetailAgain.status).toBe(200);
  });

  test('UI: ubah proyek, arsipkan lewat detail, member kehilangan akses, pulihkan dari arsip', async ({
    browser,
  }) => {
    const project = await createProject(admin.cookie, team.id, uniqueName('Proyek UI Arsip'));

    const adminContext = await browser.newContext();
    const page = await adminContext.newPage();
    await loginViaUi(page, admin.email);
    await page.goto('/proyek');
    await expectAxeClean(page, 'halaman proyek');

    const card = page.locator('li.kartu', { hasText: project.name });
    await expect(card).toBeVisible();
    await expect(card).toContainText('Belum ada tugas');
    await card.getByRole('button', { name: 'Ubah' }).click();
    const editDialog = page.locator('dialog[open]');
    await expect(editDialog).toContainText('Ubah proyek');
    const newName = uniqueName('Proyek UI Baru');
    await editDialog.locator('#proyek-nama').fill(newName);
    await editDialog.getByRole('button', { name: 'Simpan perubahan' }).click();
    await expect(editDialog).toBeHidden();
    await expect(page.getByRole('link', { name: newName })).toBeVisible();

    await page.goto(`/proyek/${project.id}`);
    await expect(page.locator('h1')).toHaveText(newName);
    await page.getByRole('button', { name: 'Arsipkan proyek' }).click();
    const archiveDialog = page.locator('dialog[open]');
    await expect(archiveDialog).toContainText('Arsipkan proyek?');
    await archiveDialog.getByRole('button', { name: 'Arsipkan proyek' }).click();
    await page.waitForURL('**/proyek?arsip=1');
    await expect(page.getByRole('link', { name: newName })).toBeVisible();
    await expect(page.locator('li.kartu', { hasText: newName })).toContainText('Diarsipkan');

    // Member tidak melihat proyek arsip dan tidak bisa membuka detailnya.
    const memberContext = await browser.newContext();
    const memberPage = await memberContext.newPage();
    await loginViaUi(memberPage, member.email);
    await memberPage.goto('/proyek');
    expect(await memberPage.locator('body').innerText()).not.toContain(newName);
    expect(await memberPage.getByRole('link', { name: 'Arsip' }).count()).toBe(0);
    expect(await memberPage.getByRole('button', { name: 'Proyek baru' }).count()).toBe(0);
    const memberRes = await memberPage.goto(`/proyek/${project.id}`);
    expect(memberRes?.status()).toBe(404);
    await memberContext.close();

    // Pulihkan dari tab Arsip.
    await page.getByRole('button', { name: 'Pulihkan' }).click();
    await expect(page.locator('li.kartu', { hasText: newName })).toHaveCount(0);
    await page.getByRole('link', { name: 'Aktif' }).click();
    await page.waitForURL((url) => url.pathname === '/proyek' && !url.search);
    await expect(page.getByRole('link', { name: newName })).toBeVisible();

    await adminContext.close();

    const memberContext2 = await browser.newContext();
    const memberPage2 = await memberContext2.newPage();
    await loginViaUi(memberPage2, member.email);
    await memberPage2.goto('/proyek');
    await expect(memberPage2.getByRole('link', { name: newName })).toBeVisible();
    await memberContext2.close();
  });
});
