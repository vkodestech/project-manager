import { expect, test } from '@playwright/test';
import {
  addMembership,
  api,
  cleanupTestData,
  closeDb,
  createChecklistItem,
  createComment,
  createProject,
  createTask,
  createTeam,
  errorCode,
  expectAxeClean,
  expectNoHorizontalOverflow,
  loginViaUi,
  registerUser,
  taskChildCounts,
  uniqueName,
  withTeam,
  type ProjectRef,
  type SessionUser,
  type TeamRef,
} from './helpers';

interface BoardTaskJson {
  readonly id: string;
  readonly title: string;
  readonly status: string;
  readonly priority: string;
  readonly position: number;
  readonly version: number;
  readonly dueDate: string | null;
  readonly assignee: { readonly id: string; readonly name: string } | null;
}

async function boardTasks(cookie: string, teamId: string, projectId: string): Promise<BoardTaskJson[]> {
  const res = await api('GET', `/api/projects/${projectId}/tasks`, {
    cookie: withTeam(cookie, teamId),
  });
  expect(res.status).toBe(200);
  return (res.json as { tasks: BoardTaskJson[] }).tasks;
}

async function projectSummary(
  cookie: string,
  teamId: string,
  projectId: string,
): Promise<{ taskTotal: number; taskDone: number; progress: { percent: number | null; label: string } }> {
  const res = await api('GET', '/api/projects', { cookie: withTeam(cookie, teamId) });
  expect(res.status).toBe(200);
  const projects = (
    res.json as {
      projects: Array<{
        id: string;
        taskTotal: number;
        taskDone: number;
        progress: { percent: number | null; label: string };
      }>;
    }
  ).projects;
  const found = projects.find((p) => p.id === projectId);
  if (!found) throw new Error('proyek tidak ditemukan di daftar');
  return found;
}

test.describe('Tugas & Board (F5, F6)', () => {
  const userIds: string[] = [];
  const teamIds: string[] = [];
  let admin: SessionUser;
  let member: SessionUser;
  let outsider: SessionUser;
  let team: TeamRef;
  let outsiderTeam: TeamRef;

  test.beforeAll(async () => {
    admin = await registerUser('Admin Tugas');
    member = await registerUser('Member Tugas');
    outsider = await registerUser('Outsider Tugas');
    userIds.push(admin.id, member.id, outsider.id);
    team = await createTeam(admin.cookie, uniqueName('Tim Tugas'));
    outsiderTeam = await createTeam(outsider.cookie, uniqueName('Tim Lain Tugas'));
    teamIds.push(team.id, outsiderTeam.id);
    await addMembership(team.id, member.id, 'MEMBER');
  });

  test.afterAll(async () => {
    await cleanupTestData(teamIds, userIds);
    await closeDb();
  });

  test('API: validasi tugas, assignee harus anggota tim, ubah detail', async () => {
    const adminSession = withTeam(admin.cookie, team.id);
    const memberSession = withTeam(member.cookie, team.id);
    const project = await createProject(admin.cookie, team.id, uniqueName('Proyek Validasi Tugas'));
    const url = `/api/projects/${project.id}/tasks`;

    const cases: Array<[string, Record<string, unknown>, string, string]> = [
      ['judul kosong', { title: '   ' }, 'title', 'Judul tugas wajib diisi.'],
      ['judul >200', { title: 'x'.repeat(201) }, 'title', 'Judul tugas maksimal 200 karakter.'],
      ['prioritas invalid', { title: 'Valid', priority: 'EXTREME' }, 'priority', 'Prioritas tugas tidak dikenal.'],
      ['status invalid', { title: 'Valid', status: 'ARCHIVED' }, 'status', 'Status tugas tidak dikenal.'],
      [
        'tenggat invalid',
        { title: 'Valid', dueDate: '2026-02-30' },
        'dueDate',
        'Tanggal tenggat tidak valid (gunakan format YYYY-MM-DD).',
      ],
      [
        'tenggat format salah',
        { title: 'Valid', dueDate: 'besok' },
        'dueDate',
        'Tanggal tenggat tidak valid (gunakan format YYYY-MM-DD).',
      ],
    ];
    for (const [label, body, field, message] of cases) {
      const res = await api('POST', url, { cookie: adminSession, body });
      expect(res.status, label).toBe(422);
      expect(errorCode(res), label).toBe('VALIDATION_ERROR');
      const fields = (res.json as { error?: { fields?: Record<string, string> } }).error?.fields;
      expect(fields?.[field], label).toBe(message);
    }

    const outsiderAssignee = await api('POST', url, {
      cookie: adminSession,
      body: { title: 'Assignee luar tim', assigneeId: outsider.id },
    });
    expect(outsiderAssignee.status).toBe(422);
    expect(errorCode(outsiderAssignee)).toBe('VALIDATION_ERROR');
    expect(
      (outsiderAssignee.json as { error?: { fields?: Record<string, string> } }).error?.fields
        ?.assigneeId,
    ).toBe('Penanggung jawab harus anggota tim ini.');

    // Member tim boleh membuat tugas; assignee anggota tim & tenggat lewat boleh.
    const created = await api('POST', url, {
      cookie: memberSession,
      body: {
        title: '  Tugas Anggota  ',
        description: 'Deskripsi',
        priority: 'HIGH',
        assigneeId: member.id,
        dueDate: '2020-01-01',
      },
    });
    expect(created.status).toBe(201);
    const task = (created.json as { task: BoardTaskJson }).task;
    expect(task.title).toBe('Tugas Anggota');
    expect(task.status).toBe('TODO');
    expect(task.priority).toBe('HIGH');
    expect(task.assignee?.id).toBe(member.id);
    expect(task.dueDate).toBe('2020-01-01');
    expect(task.version).toBe(0);
    expect(task.position).toBe(0);

    const patch = await api('PATCH', `/api/tasks/${task.id}`, {
      cookie: memberSession,
      body: {
        title: 'Tugas Diperbarui',
        description: null,
        priority: 'URGENT',
        assigneeId: null,
        dueDate: null,
      },
    });
    expect(patch.status).toBe(200);
    const updated = (patch.json as { task: BoardTaskJson }).task;
    expect(updated.title).toBe('Tugas Diperbarui');
    expect(updated.priority).toBe('URGENT');
    expect(updated.assignee).toBeNull();
    expect(updated.dueDate).toBeNull();
    expect(updated.version).toBe(1);

    const emptyPatch = await api('PATCH', `/api/tasks/${task.id}`, {
      cookie: adminSession,
      body: {},
    });
    expect(emptyPatch.status).toBe(422);
    expect(errorCode(emptyPatch)).toBe('VALIDATION_ERROR');

    const badPatch = await api('PATCH', `/api/tasks/${task.id}`, {
      cookie: adminSession,
      body: { assigneeId: outsider.id },
    });
    expect(badPatch.status).toBe(422);
    expect(
      (badPatch.json as { error?: { fields?: Record<string, string> } }).error?.fields?.assigneeId,
    ).toBe('Penanggung jawab harus anggota tim ini.');
  });

  test('API: pindah dengan version, urutan position, konflik 409, hapus cascade + progres', async () => {
    const adminSession = withTeam(admin.cookie, team.id);
    const project = await createProject(admin.cookie, team.id, uniqueName('Proyek Pindah'));
    const a = await createTask(admin.cookie, team.id, project.id, 'Tugas A');
    const b = await createTask(admin.cookie, team.id, project.id, 'Tugas B');
    const c = await createTask(admin.cookie, team.id, project.id, 'Tugas C');

    let tasks = await boardTasks(admin.cookie, team.id, project.id);
    expect(tasks.map((t) => t.id)).toEqual([a.id, b.id, c.id]);
    expect(tasks.map((t) => t.position)).toEqual([0, 1, 2]);

    const cTask = tasks.find((t) => t.id === c.id);
    if (!cTask) throw new Error('Tugas C hilang');

    // Pindahkan C ke urutan pertama kolom TODO.
    const moveC = await api('POST', `/api/tasks/${c.id}/pindah`, {
      cookie: adminSession,
      body: { status: 'TODO', position: 0, version: cTask.version },
    });
    expect(moveC.status).toBe(200);
    expect((moveC.json as { task: BoardTaskJson }).task.version).toBe(cTask.version + 1);

    tasks = await boardTasks(admin.cookie, team.id, project.id);
    expect(tasks.filter((t) => t.status === 'TODO').map((t) => t.id)).toEqual([c.id, a.id, b.id]);
    expect(tasks.filter((t) => t.status === 'TODO').map((t) => t.position)).toEqual([0, 1, 2]);

    // Versi basi ditolak 409.
    const stale = await api('POST', `/api/tasks/${c.id}/pindah`, {
      cookie: adminSession,
      body: { status: 'DONE', position: 0, version: cTask.version },
    });
    expect(stale.status).toBe(409);
    expect(errorCode(stale)).toBe('VERSION_CONFLICT');

    // Pindah lintas kolom.
    const aTask = tasks.find((t) => t.id === a.id);
    if (!aTask) throw new Error('Tugas A hilang');
    const moveA = await api('POST', `/api/tasks/${a.id}/pindah`, {
      cookie: adminSession,
      body: { status: 'IN_PROGRESS', position: 0, version: aTask.version },
    });
    expect(moveA.status).toBe(200);
    const aMoved = (moveA.json as { task: BoardTaskJson }).task;
    expect(aMoved.status).toBe('IN_PROGRESS');
    expect(aMoved.position).toBe(0);

    const moveADone = await api('POST', `/api/tasks/${a.id}/pindah`, {
      cookie: adminSession,
      body: { status: 'DONE', position: 0, version: aMoved.version },
    });
    expect(moveADone.status).toBe(200);

    const invalidMove = await api('POST', `/api/tasks/${a.id}/pindah`, {
      cookie: adminSession,
      body: { status: 'NOPE', version: 2 },
    });
    expect(invalidMove.status).toBe(422);
    expect(errorCode(invalidMove)).toBe('VALIDATION_ERROR');

    const missingVersion = await api('POST', `/api/tasks/${a.id}/pindah`, {
      cookie: adminSession,
      body: { status: 'TODO' },
    });
    expect(missingVersion.status).toBe(422);
    expect(errorCode(missingVersion)).toBe('VALIDATION_ERROR');

    // Tambah tugas D di TODO, lalu hapus B yang memiliki checklist & komentar.
    const d = await createTask(admin.cookie, team.id, project.id, 'Tugas D');
    await createChecklistItem(admin.cookie, team.id, b.id, 'Item akan terhapus');
    await createComment(admin.cookie, team.id, b.id, 'Komentar akan terhapus');
    expect(await taskChildCounts(b.id)).toEqual({ checklist: 1, comments: 1 });

    const del = await api('DELETE', `/api/tasks/${b.id}`, { cookie: adminSession });
    expect(del.status).toBe(200);
    expect((del.json as { ok: boolean; id: string }).id).toBe(b.id);
    expect(await taskChildCounts(b.id)).toEqual({ checklist: 0, comments: 0 });

    const goneChecklist = await api('GET', `/api/tasks/${b.id}/checklist`, { cookie: adminSession });
    const goneComments = await api('GET', `/api/tasks/${b.id}/comments`, { cookie: adminSession });
    expect(goneChecklist.status).toBe(404);
    expect(goneComments.status).toBe(404);

    tasks = await boardTasks(admin.cookie, team.id, project.id);
    expect(tasks.map((t) => t.id)).not.toContain(b.id);
    const todo = tasks.filter((t) => t.status === 'TODO');
    expect(todo.map((t) => t.id)).toEqual([c.id, d.id]);
    expect(todo.map((t) => t.position)).toEqual([0, 1]);

    const summary = await projectSummary(admin.cookie, team.id, project.id);
    expect(summary.taskTotal).toBe(3);
    expect(summary.taskDone).toBe(1);
    expect(summary.progress).toEqual({ total: 3, done: 1, percent: 33, label: '33%' });
  });

  test('UI: tambah dengan validasi, pindah, ubah, urutkan, keyboard, konflik, hapus, mobile', async ({
    browser,
  }) => {
    const project: ProjectRef = await createProject(
      admin.cookie,
      team.id,
      uniqueName('Proyek Board UI'),
    );
    await createTask(admin.cookie, team.id, project.id, 'Tugas Satu');
    await createTask(admin.cookie, team.id, project.id, 'Tugas Dua');
    await createTask(admin.cookie, team.id, project.id, 'Tugas Tiga', { status: 'IN_PROGRESS' });

    const context = await browser.newContext();
    const page = await context.newPage();
    await loginViaUi(page, admin.email);
    await page.goto(`/board?proyek=${project.id}`);
    await expect(page.getByRole('region', { name: `Board proyek ${project.name}` })).toBeVisible();
    await expectAxeClean(page, 'halaman board');

    // Tambah tugas: submit kosong memunculkan galat validasi server.
    await page.locator('#tambah-TODO').click();
    const addDialog = page.locator('dialog[open]');
    await expect(addDialog).toContainText('Tambah tugas');
    await addDialog.getByRole('button', { name: 'Tambah tugas', exact: true }).click();
    await expect(addDialog.getByText('Judul tugas wajib diisi.')).toBeVisible();
    await expect(addDialog.locator('#tugas-judul')).toHaveAttribute('aria-invalid', 'true');

    await addDialog.locator('#tugas-judul').fill('Tugas UI Baru');
    await addDialog.locator('#tugas-deskripsi').fill('Deskripsi UI');
    await addDialog.locator('#tugas-prioritas').selectOption('HIGH');
    await addDialog.locator('#tugas-tenggat').fill('2020-01-01');
    await addDialog.locator('#tugas-penanggung').selectOption(member.id);
    await addDialog.getByRole('button', { name: 'Tambah tugas', exact: true }).click();
    await expect(addDialog).toBeHidden();

    const todoSection = page.locator('section[data-status="TODO"]');
    const newCard = todoSection.locator('article', { hasText: 'Tugas UI Baru' });
    await expect(newCard).toBeVisible();
    await expect(newCard.locator('.tugas-tenggat.lewat')).toContainText('Terlambat');
    await expect(newCard).toContainText(member.name);

    // Pindah kolom lewat select "Pindahkan ke".
    await newCard
      .getByLabel('Pindahkan Tugas UI Baru ke kolom')
      .selectOption('DONE');
    const doneSection = page.locator('section[data-status="DONE"]');
    await expect(doneSection.locator('article', { hasText: 'Tugas UI Baru' })).toBeVisible();
    await expect(doneSection.locator('.kolom-hitung')).toContainText('1');

    // Ubah judul lewat dialog.
    await doneSection
      .locator('article', { hasText: 'Tugas UI Baru' })
      .getByRole('button', { name: 'Ubah', exact: true })
      .click();
    const editDialog = page.locator('dialog[open]');
    await expect(editDialog).toContainText('Ubah tugas');
    await editDialog.locator('#tugas-judul').fill('Tugas UI Diubah');
    await editDialog.getByRole('button', { name: 'Simpan perubahan' }).click();
    await expect(editDialog).toBeHidden();
    await expect(doneSection.locator('article', { hasText: 'Tugas UI Diubah' })).toBeVisible();

    // Urutkan dengan tombol Naik, lalu keyboard ArrowDown/ArrowRight.
    await page.reload();
    const todoCardDua = page.locator('section[data-status="TODO"] article', { hasText: 'Tugas Dua' });
    await todoCardDua.getByRole('button', { name: 'Naik', exact: true }).click();
    await expect(
      page.locator('section[data-status="TODO"] .kolom-daftar .tugas-judul'),
    ).toHaveText(['Tugas Dua', 'Tugas Satu']);

    await page.reload();
    const cardDua = page.locator('section[data-status="TODO"] article', { hasText: 'Tugas Dua' });
    await cardDua.focus();
    await page.keyboard.press('ArrowDown');
    await expect(
      page.locator('section[data-status="TODO"] .kolom-daftar .tugas-judul'),
    ).toHaveText(['Tugas Satu', 'Tugas Dua']);
    await expect(
      page.locator('section[data-status="TODO"] article', { hasText: 'Tugas Dua' }),
    ).toBeFocused();

    await page.keyboard.press('ArrowRight');
    await expect(
      page.locator('section[data-status="IN_PROGRESS"] article', { hasText: 'Tugas Dua' }),
    ).toBeVisible();

    // Konflik versi: ubah tugas lewat API di belakang layar, lalu aksi UI memakai versi basi.
    const staleTitle = uniqueName('Tugas Satu Server');
    const currentTasks = await boardTasks(admin.cookie, team.id, project.id);
    const one = currentTasks.find((t) => t.title === 'Tugas Satu');
    if (!one) throw new Error('Tugas Satu tidak ditemukan');
    const serverPatch = await api('PATCH', `/api/tasks/${one.id}`, {
      cookie: withTeam(admin.cookie, team.id),
      body: { title: staleTitle },
    });
    expect(serverPatch.status).toBe(200);

    const staleCard = page.locator('article', { hasText: 'Tugas Satu' });
    await staleCard.getByLabel('Pindahkan Tugas Satu ke kolom').selectOption('DONE');
    const conflictAlert = page.locator('.form-alert.galat[role="alert"]');
    await expect(conflictAlert).toContainText('Papan sudah dimuat ulang dengan data terbaru');
    await expect(page.locator('article', { hasText: staleTitle })).toBeVisible();

    // Hapus: batal tidak mengubah data, konfirmasi menghapus dan progres dihitung ulang.
    const beforeDelete = await projectSummary(admin.cookie, team.id, project.id);
    const deleteButton = page.getByRole('button', { name: `Hapus tugas ${staleTitle}` });
    await deleteButton.click();
    const deleteDialog = page.locator('dialog[open]');
    await expect(deleteDialog).toContainText('Hapus tugas?');
    await expect(deleteDialog).toContainText(staleTitle);
    await expect(deleteDialog).toContainText('Checklist dan komentar');
    await deleteDialog.getByRole('button', { name: 'Batal', exact: true }).click();
    await expect(deleteDialog).toBeHidden();
    await expect(page.locator('article', { hasText: staleTitle })).toBeVisible();

    await deleteButton.click();
    const deleteDialog2 = page.locator('dialog[open]');
    await deleteDialog2.getByRole('button', { name: 'Hapus tugas', exact: true }).click();
    await expect(deleteDialog2).toBeHidden();
    await expect(page.locator('article', { hasText: staleTitle })).toHaveCount(0);
    await expect
      .poll(async () => (await projectSummary(admin.cookie, team.id, project.id)).taskTotal)
      .toBe(beforeDelete.taskTotal - 1);

    // Layar sempit: kolom dapat digulir horizontal tanpa overflow halaman.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/board?proyek=${project.id}`);
    await expect(page.getByRole('region', { name: `Board proyek ${project.name}` })).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await context.close();
  });
});
