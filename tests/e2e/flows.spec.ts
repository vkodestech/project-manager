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
  expectNoHorizontalOverflow,
  loginViaUi,
  registerUser,
  uniqueName,
  withTeam,
  type ProjectRef,
  type SessionUser,
  type TaskRef,
  type TeamRef,
} from './helpers';

async function projectIdByName(cookie: string, teamId: string, name: string): Promise<string> {
  const res = await api('GET', '/api/projects', { cookie: withTeam(cookie, teamId) });
  expect(res.status).toBe(200);
  const body = res.json as { projects?: Array<{ id: string; name: string }> } | null;
  const found = body?.projects?.find((p) => p.name === name);
  if (!found) throw new Error(`proyek ${name} tidak ditemukan lewat API`);
  return found.id;
}

async function detailPathFor(projectId: string, taskId: string): Promise<string> {
  return `/proyek/${projectId}/tugas/${taskId}`;
}

test.describe('Alur pengguna utama (F3, F5–F8)', () => {
  const userIds: string[] = [];
  const teamIds: string[] = [];
  let admin: SessionUser;
  let team: TeamRef;

  test.beforeAll(async () => {
    admin = await registerUser('Admin Alur');
    userIds.push(admin.id);
    team = await createTeam(admin.cookie, uniqueName('Tim Alur'));
    teamIds.push(team.id);
  });

  test.afterAll(async () => {
    await cleanupTestData(teamIds, userIds);
    await closeDb();
  });

  async function freshTask(prefix: string, extra: Record<string, unknown> = {}): Promise<{
    project: ProjectRef;
    task: TaskRef;
  }> {
    const project = await createProject(admin.cookie, team.id, uniqueName(`${prefix} Proyek`));
    const task = await createTask(
      admin.cookie,
      team.id,
      project.id,
      uniqueName(`${prefix} Tugas`),
      { description: 'Deskripsi tugas E2E', priority: 'HIGH', ...extra },
    );
    return { project, task };
  }

  test('proyek baru → Board → detail tugas → checklist bertahan setelah muat ulang', async ({ page }) => {
    await loginViaUi(page, admin.email);

    const projectName = uniqueName('Proyek UI');
    await page.goto('/proyek');
    await page.getByRole('button', { name: 'Proyek baru' }).click();
    const dialog = page.locator('dialog[open]');
    await expect(dialog).toBeVisible();
    await dialog.locator('#proyek-nama').fill(projectName);
    await dialog.getByRole('button', { name: 'Buat proyek' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('link', { name: projectName })).toBeVisible();

    const projectId = await projectIdByName(admin.cookie, team.id, projectName);
    const task = await createTask(admin.cookie, team.id, projectId, uniqueName('Tugas UI'), {
      description: 'Deskripsi tugas E2E',
      priority: 'HIGH',
    });

    await page.goto(`/board?proyek=${projectId}`);
    const cardLink = page.getByRole('link', { name: task.title });
    await expect(cardLink).toBeVisible();
    const card = page.locator(`#task-${task.id}`);
    await expect(card).not.toContainText('Checklist');

    await cardLink.click();
    await page.waitForURL(`**${await detailPathFor(projectId, task.id)}`);
    await expect(page.locator('h1')).toHaveText(task.title);
    await expect(page.getByText('Belum ada item checklist.')).toBeVisible();
    await expect(page.locator('.checklist-kepala .lencana')).toHaveText('Checklist 0/0');

    // Validasi klien: submit kosong.
    await page.getByRole('button', { name: 'Tambah item' }).click();
    const input = page.getByLabel('Teks item checklist baru');
    await expect(page.getByText('Teks item checklist wajib diisi.')).toBeVisible();
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(input).toBeFocused();

    await input.fill('  Siapkan slide demo  ');
    await page.getByRole('button', { name: 'Tambah item' }).click();
    const first = page.getByRole('checkbox', { name: 'Siapkan slide demo' });
    await expect(first).toBeVisible();
    await expect(first).not.toBeChecked();
    await expect(input).toHaveValue('');
    await expect(page.locator('.checklist-kepala .lencana')).toHaveText('Checklist 0/1');

    await input.fill('Latihan presentasi');
    await page.getByRole('button', { name: 'Tambah item' }).click();
    await expect(page.getByRole('checkbox', { name: 'Latihan presentasi' })).toBeVisible();

    await first.check();
    await expect(page.locator('.checklist-kepala .lencana')).toHaveText('Checklist 1/2');
    await expect(page.getByRole('progressbar', { name: 'Kemajuan checklist' })).toHaveAttribute(
      'aria-valuenow',
      '1',
    );

    // Urutkan: naikkan item kedua, lalu hapus item pertama.
    await page.getByRole('button', { name: 'Naikkan item Latihan presentasi' }).click();
    await expect(page.locator('.checklist-daftar .checklist-teks')).toHaveText([
      'Latihan presentasi',
      'Siapkan slide demo',
    ]);
    await page.getByRole('button', { name: 'Hapus item Latihan presentasi' }).click();
    await expect(page.locator('.checklist-daftar .checklist-teks')).toHaveText([
      'Siapkan slide demo',
    ]);

    await page.reload();
    await expect(page.locator('h1')).toHaveText(task.title);
    await expect(page.getByRole('checkbox', { name: 'Siapkan slide demo' })).toBeChecked();
    await expect(page.locator('.checklist-kepala .lencana')).toHaveText('Checklist 1/1');

    await expectAxeClean(page, 'detail tugas');
    await page.getByRole('link', { name: 'Kembali ke proyek' }).click();
    await page.waitForURL(`**/proyek/${projectId}`);
    await expect(page.locator(`#task-${task.id}`)).toContainText('Checklist 1/1');
  });

  test('komentar: validasi, teks literal (tanpa XSS), batal hapus, lalu hapus', async ({ page }) => {
    const { project, task } = await freshTask('Komentar');
    await loginViaUi(page, admin.email);
    await page.goto(await detailPathFor(project.id, task.id));

    await expect(page.getByText('Belum ada komentar.')).toBeVisible();
    const textarea = page.getByLabel('Tulis komentar');
    await page.getByRole('button', { name: 'Kirim komentar' }).click();
    await expect(page.getByText('Teks komentar wajib diisi.')).toBeVisible();
    await expect(textarea).toHaveAttribute('aria-invalid', 'true');

    await textarea.fill('  Siap dipresentasikan  ');
    await page.getByRole('button', { name: 'Kirim komentar' }).click();
    await expect(page.locator('.komentar-item')).toHaveCount(1);
    await expect(page.locator('.komentar-item .komentar-teks')).toHaveText(
      'Siap dipresentasikan',
    );
    await expect(page.locator('.komentar-ringkas')).toHaveText('1 komentar');
    await expect(textarea).toHaveValue('');

    const literal = '<script>window.__xss = 1</script> Halo <b>tebal</b>';
    await textarea.fill(literal);
    await page.getByRole('button', { name: 'Kirim komentar' }).click();
    await expect(page.locator('.komentar-item')).toHaveCount(2);
    await expect(page.locator('.komentar-item .komentar-teks').nth(1)).toHaveText(literal);
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
    await expect(page.locator('.komentar-item b')).toHaveCount(0);

    // Batal hapus tidak mengubah daftar.
    const deleteButton = page.getByRole('button', { name: /^Hapus komentar dari Admin Alur/ });
    await expect(deleteButton).toHaveCount(2);
    await deleteButton.first().click();
    const dialog = page.locator('dialog[open]');
    await expect(dialog.getByRole('heading', { name: 'Hapus komentar?' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Batal' }).click();
    await expect(page.locator('.komentar-item')).toHaveCount(2);

    // Konfirmasi hapus.
    await deleteButton.first().click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Hapus komentar', exact: true }).click();
    await expect(page.locator('.komentar-item')).toHaveCount(1);
    await expect(page.locator('.komentar-item .komentar-teks')).toHaveText(literal);
    await expect(page.locator('.komentar-ringkas')).toHaveText('1 komentar');

    await page.reload();
    await expect(page.locator('.komentar-item')).toHaveCount(1);
    await expect(page.locator('.komentar-item .komentar-teks')).toHaveText(literal);
    await expectAxeClean(page, 'detail tugas dengan komentar');
  });

  test('mobile 390px: tanpa overflow, target sentuh ≥44px, axe bersih; proyek arsip baca-saja', async ({
    page,
  }) => {
    const { project, task } = await freshTask('Mobile');
    const itemId = await api('POST', `/api/tasks/${task.id}/checklist`, {
      cookie: withTeam(admin.cookie, team.id),
      body: { content: 'Item checklist mobile' },
    });
    expect(itemId.status).toBe(201);
    await api('POST', `/api/tasks/${task.id}/comments`, {
      cookie: withTeam(admin.cookie, team.id),
      body: { body: 'Komentar mobile' },
    });

    await loginViaUi(page, admin.email);

    // Detail tugas pada 390px.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(await detailPathFor(project.id, task.id));
    await expect(page.locator('h1')).toHaveText(task.title);
    await expectNoHorizontalOverflow(page);
    await expectAxeClean(page, 'detail tugas mobile');

    const smallTargets = await page.evaluate(() => {
      const out: string[] = [];
      const selector =
        'main button, main a.tombol, main .checklist-centang, main input.form-input, main textarea, main a.tugas-judul-tautan';
      for (const el of document.querySelectorAll(selector)) {
        if (!(el instanceof HTMLElement)) continue;
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        if (rect.width === 0 || rect.height === 0 || style.visibility === 'hidden') continue;
        if (rect.height < 43.5) {
          const name = (el.getAttribute('aria-label') ?? el.textContent ?? el.tagName)
            .trim()
            .slice(0, 30);
          out.push(`${name}:${Math.round(rect.height)}`);
        }
      }
      return out.slice(0, 8);
    });
    expect(smallTargets, 'target sentuh <44px di detail mobile').toEqual([]);

    // Board pada 390px: kolom boleh digulir horizontal di dalam .papan, halaman tidak overflow.
    await page.goto(`/board?proyek=${project.id}`);
    await expect(page.getByRole('link', { name: task.title })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await expectAxeClean(page, 'board mobile');
    await page.screenshot({ path: 'test-results/board-390.png', fullPage: true });

    // Proyek arsip: ADMIN baca-saja di UI.
    const archive = await api('POST', `/api/projects/${project.id}/arsip`, {
      cookie: withTeam(admin.cookie, team.id),
      body: {},
    });
    expect(archive.status).toBe(200);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(await detailPathFor(project.id, task.id));
    await expect(page.getByText('Diarsipkan · hanya baca')).toBeVisible();
    await expect(page.getByText('Proyek diarsipkan. Checklist hanya dapat dibaca.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Tambah item' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Kirim komentar' })).toHaveCount(0);
    await expect(page.getByRole('checkbox').first()).toBeDisabled();
    await expect(page.getByRole('button', { name: /^Hapus komentar dari/ })).toHaveCount(0);
    await expectAxeClean(page, 'detail tugas arsip');

    const restore = await api('POST', `/api/projects/${project.id}/pulihkan`, {
      cookie: withTeam(admin.cookie, team.id),
      body: {},
    });
    expect(restore.status).toBe(200);
  });

  test('member dapat berkomentar dan hanya melihat tombol hapus untuk komentarnya sendiri', async ({
    page,
    browser,
  }) => {
    const member = await registerUser('Member Alur');
    userIds.push(member.id);
    await addMembership(team.id, member.id, 'MEMBER');

    const { project, task } = await freshTask('Peran');
    const adminComment = await api('POST', `/api/tasks/${task.id}/comments`, {
      cookie: withTeam(admin.cookie, team.id),
      body: { body: 'Komentar admin' },
    });
    const adminCommentId = (adminComment.json as { comment?: { id: string } } | null)?.comment?.id;
    expect(adminCommentId).toBeTruthy();

    await loginViaUi(page, admin.email);
    await page.goto(await detailPathFor(project.id, task.id));
    await expect(page.getByRole('button', { name: /^Hapus komentar dari Admin Alur/ })).toHaveCount(1);

    const memberContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const memberPage = await memberContext.newPage();
    try {
      await loginViaUi(memberPage, member.email);
      await memberPage.goto(await detailPathFor(project.id, task.id));
      await expect(memberPage.getByText('Komentar admin')).toBeVisible();
      await expect(memberPage.getByRole('button', { name: /^Hapus komentar dari/ })).toHaveCount(0);

      await memberPage.getByLabel('Tulis komentar').fill('Komentar member');
      await memberPage.getByRole('button', { name: 'Kirim komentar' }).click();
      await expect(memberPage.getByText('Komentar member')).toBeVisible();
      const ownDelete = memberPage.getByRole('button', { name: /^Hapus komentar dari Member Alur/ });
      await expect(ownDelete).toHaveCount(1);

      // Member tidak dapat menghapus komentar admin lewat API langsung.
      const forbidden = await api('DELETE', `/api/tasks/${task.id}/comments/${adminCommentId}`, {
        cookie: withTeam(member.cookie, team.id),
      });
      expect(forbidden.status).toBe(403);
      expect(errorCode(forbidden)).toBe('FORBIDDEN');
    } finally {
      await memberContext.close();
    }

    // Admin boleh menghapus komentar member.
    const list = await api('GET', `/api/tasks/${task.id}/comments`, {
      cookie: withTeam(admin.cookie, team.id),
    });
    const comments = (list.json as { comments?: Array<{ id: string; author: { name: string } }> } | null)
      ?.comments;
    const memberComment = comments?.find((c) => c.author.name === 'Member Alur');
    expect(memberComment?.id).toBeTruthy();
    if (memberComment) {
      const deleted = await api('DELETE', `/api/tasks/${task.id}/comments/${memberComment.id}`, {
        cookie: withTeam(admin.cookie, team.id),
      });
      expect(deleted.status).toBe(200);
      const after = await api('GET', `/api/tasks/${task.id}/comments`, {
        cookie: withTeam(admin.cookie, team.id),
      });
      expect((after.json as { comments?: unknown[] }).comments).toHaveLength(1);
    }
  });
});
