import { expect, test } from '@playwright/test';
import {
  BASE_URL,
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

// Valid 1x1 transparent PNG for image upload tests.
const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const PNG_BYTES = Buffer.from(PNG_BASE64, 'base64');

async function uploadFile(
  projectId: string,
  cookie: string,
  bytes: Buffer,
  mimeType = 'image/png',
  filename = 'photo.png',
): Promise<{ status: number; json: unknown; headers: Headers; text: string }> {
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(bytes)], { type: mimeType }), filename);
  const res = await fetch(`${BASE_URL}/api/projects/${projectId}/files`, {
    method: 'POST',
    headers: { Cookie: cookie, Origin: BASE_URL },
    body: form,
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

test.describe('Project management (F3)', () => {
  const userIds: string[] = [];
  const teamIds: string[] = [];
  let admin: SessionUser;
  let member: SessionUser;
  let team: TeamRef;

  test.beforeAll(async () => {
    admin = await registerUser('Project Admin');
    member = await registerUser('Project Member');
    userIds.push(admin.id, member.id);
    team = await createTeam(admin.cookie, uniqueName('Project Team'));
    teamIds.push(team.id);
    await addMembership(team.id, member.id, 'MEMBER');
  });

  test.afterAll(async () => {
    await cleanupTestData(teamIds, userIds);
    await closeDb();
  });

  test('API: create/update project — ADMIN only, 422 validation, case-insensitive unique name 409', async () => {
    const adminSession = withTeam(admin.cookie, team.id);
    const memberSession = withTeam(member.cookie, team.id);
    const name = uniqueName('Validation Project');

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
      body: { name, description: 'Initial description' },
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
      body: { name: uniqueName('Changed By Member') },
    });
    expect(memberPatch.status).toBe(403);
    expect(errorCode(memberPatch)).toBe('FORBIDDEN');

    const renamed = uniqueName('Renamed Project');
    const patch = await api('PATCH', `/api/projects/${project.id}`, {
      cookie: adminSession,
      body: { name: renamed, description: 'New description' },
    });
    expect(patch.status).toBe(200);
    expect((patch.json as { project: { name: string; description: string } }).project.name).toBe(
      renamed,
    );

    const renamedAgain = uniqueName('Another Unique Project');
    const patchAgain = await api('PATCH', `/api/projects/${project.id}`, {
      cookie: adminSession,
      body: { name: renamedAgain },
    });
    expect(patchAgain.status).toBe(200);
    const second = await createProject(admin.cookie, team.id, uniqueName('Second Project'));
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

  test('API: project list includes task counts & progress; archive/restore per role', async () => {
    const adminSession = withTeam(admin.cookie, team.id);
    const memberSession = withTeam(member.cookie, team.id);

    const project = await createProject(admin.cookie, team.id, uniqueName('Progress Project'));
    const t1 = await createTask(admin.cookie, team.id, project.id, uniqueName('Done One'));
    await createTask(admin.cookie, team.id, project.id, uniqueName('Not Done'));

    const board = await api('GET', `/api/projects/${project.id}/tasks`, { cookie: adminSession });
    expect(board.status).toBe(200);
    const boardTasks = (board.json as { tasks: Array<{ id: string; version: number }> }).tasks;
    const target = boardTasks.find((t) => t.id === t1.id);
    expect(target).toBeTruthy();
    const moved = await api('POST', `/api/tasks/${t1.id}/move`, {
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

    const emptyProject = await createProject(admin.cookie, team.id, uniqueName('Empty Project'));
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
      label: 'No tasks yet',
    });

    const memberArchive = await api('POST', `/api/projects/${project.id}/archive`, {
      cookie: memberSession,
      body: {},
    });
    expect(memberArchive.status).toBe(403);
    expect(errorCode(memberArchive)).toBe('FORBIDDEN');

    const archive = await api('POST', `/api/projects/${project.id}/archive`, {
      cookie: adminSession,
      body: {},
    });
    expect(archive.status).toBe(200);

    const memberDetail = await api('GET', `/api/projects/${project.id}`, { cookie: memberSession });
    expect(memberDetail.status).toBe(404);

    const memberList = await api('GET', '/api/projects', { cookie: memberSession });
    expect(memberList.status).toBe(200);
    expect(memberList.text).not.toContain(project.name);

    const memberArchiveList = await api('GET', '/api/projects?archived=1', { cookie: memberSession });
    expect(memberArchiveList.status).toBe(403);
    expect(errorCode(memberArchiveList)).toBe('FORBIDDEN');

    const adminArchiveList = await api('GET', '/api/projects?archived=1', { cookie: adminSession });
    expect(adminArchiveList.status).toBe(200);
    const archived = (
      adminArchiveList.json as { projects: Array<{ id: string; archivedAt: string | null }> }
    ).projects.find((p) => p.id === project.id);
    expect(archived?.archivedAt).toBeTruthy();

    const archivedPatch = await api('PATCH', `/api/projects/${project.id}`, {
      cookie: adminSession,
      body: { name: uniqueName('Edit Archive') },
    });
    expect(archivedPatch.status).toBe(409);
    expect(errorCode(archivedPatch)).toBe('PROJECT_ARCHIVED');

    const memberRestore = await api('POST', `/api/projects/${project.id}/restore`, {
      cookie: memberSession,
      body: {},
    });
    expect(memberRestore.status).toBe(404);

    const restore = await api('POST', `/api/projects/${project.id}/restore`, {
      cookie: adminSession,
      body: {},
    });
    expect(restore.status).toBe(200);
    const memberDetailAgain = await api('GET', `/api/projects/${project.id}`, {
      cookie: memberSession,
    });
    expect(memberDetailAgain.status).toBe(200);
  });

  test('UI: edit project, archive from details, member loses access, restore from archive', async ({
    browser,
  }) => {
    const project = await createProject(admin.cookie, team.id, uniqueName('UI Archive Project'));

    const adminContext = await browser.newContext();
    const page = await adminContext.newPage();
    await loginViaUi(page, admin.email);
    await page.goto('/projects');
    await expectAxeClean(page, 'projects page');

    const card = page.locator('li.card', { hasText: project.name });
    await expect(card).toBeVisible();
    await expect(card).toContainText('No tasks yet');
    await card.getByRole('button', { name: 'Edit' }).click();
    const editDialog = page.locator('dialog[open]');
    await expect(editDialog).toContainText('Edit project');
    const newName = uniqueName('New UI Project');
    await editDialog.locator('#project-name').fill(newName);
    await editDialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(editDialog).toBeHidden();
    await expect(page.getByRole('link', { name: newName })).toBeVisible();

    await page.goto(`/projects/${project.id}`);
    await expect(page.locator('h1')).toHaveText(newName);
    await page.getByRole('button', { name: 'Archive project' }).click();
    const archiveDialog = page.locator('dialog[open]');
    await expect(archiveDialog).toContainText('Archive project?');
    await archiveDialog.getByRole('button', { name: 'Archive project' }).click();
    await page.waitForURL('**/projects?archived=1');
    await expect(page.getByRole('link', { name: newName })).toBeVisible();
    await expect(page.locator('li.card', { hasText: newName })).toContainText('Archived');

    // Member does not see archived projects and cannot open their details.
    const memberContext = await browser.newContext();
    const memberPage = await memberContext.newPage();
    await loginViaUi(memberPage, member.email);
    await memberPage.goto('/projects');
    expect(await memberPage.locator('body').innerText()).not.toContain(newName);
    expect(await memberPage.getByRole('link', { name: 'Archived' }).count()).toBe(0);
    expect(await memberPage.getByRole('button', { name: 'New project' }).count()).toBe(0);
    const memberRes = await memberPage.goto(`/projects/${project.id}`);
    expect(memberRes?.status()).toBe(404);
    await memberContext.close();

    // Restore from the Archived tab.
    await page.getByRole('button', { name: 'Restore' }).click();
    await expect(page.locator('li.card', { hasText: newName })).toHaveCount(0);
    await page.getByRole('link', { name: 'Active' }).click();
    await page.waitForURL((url) => url.pathname === '/projects' && !url.search);
    await expect(page.getByRole('link', { name: newName })).toBeVisible();

    await adminContext.close();

    const memberContext2 = await browser.newContext();
    const memberPage2 = await memberContext2.newPage();
    await loginViaUi(memberPage2, member.email);
    await memberPage2.goto('/projects');
    await expect(memberPage2.getByRole('link', { name: newName })).toBeVisible();
    await memberContext2.close();
  });

  test('API: project files — upload/register/serve/download/delete by any member, validation, archive', async () => {
    const adminSession = withTeam(admin.cookie, team.id);
    const memberSession = withTeam(member.cookie, team.id);
    const project = await createProject(admin.cookie, team.id, uniqueName('File Project'));

    const invalid = await uploadFile(
      project.id,
      adminSession,
      Buffer.from('<html>not an image</html>'),
    );
    expect(invalid.status).toBe(422);
    expect(errorCode(invalid)).toBe('VALIDATION_ERROR');
    expect(
      (invalid.json as { error?: { fields?: Record<string, string> } } | null)?.error?.fields?.file,
    ).toBeTruthy();

    const empty = await uploadFile(project.id, adminSession, Buffer.alloc(0));
    expect(empty.status).toBe(422);
    expect(errorCode(empty)).toBe('VALIDATION_ERROR');

    const tooLarge = await uploadFile(
      project.id,
      adminSession,
      Buffer.alloc(2 * 1024 * 1024 + 1),
    );
    expect(tooLarge.status).toBe(413);
    expect(errorCode(tooLarge)).toBe('PAYLOAD_TOO_LARGE');

    // All team members may upload project files.
    const uploadedByMember = await uploadFile(project.id, memberSession, PNG_BYTES);
    expect(uploadedByMember.status).toBe(201);
    const first = (
      uploadedByMember.json as {
        file: { id: string; filename: string; mimeType: string; size: number };
      }
    ).file;
    expect(first.filename).toBe('photo.png');
    expect(first.mimeType).toBe('image/png');
    expect(first.size).toBe(PNG_BYTES.length);

    const uploadedByAdmin = await uploadFile(
      project.id,
      adminSession,
      PNG_BYTES,
      'image/png',
      '../photo two.png',
    );
    expect(uploadedByAdmin.status).toBe(201);
    const second = (uploadedByAdmin.json as { file: { id: string; filename: string } }).file;
    expect(second.filename).toBe('photo two.png');

    const listed = await api('GET', `/api/projects/${project.id}/files`, {
      cookie: memberSession,
    });
    expect(listed.status).toBe(200);
    const files = (listed.json as { files: Array<{ id: string; filename: string }> }).files;
    expect(files.map((file) => file.filename)).toEqual(['photo.png', 'photo two.png']);

    const inlineRes = await fetch(`${BASE_URL}/api/projects/${project.id}/files/${first.id}`, {
      headers: { Cookie: memberSession },
    });
    expect(inlineRes.status).toBe(200);
    expect(inlineRes.headers.get('content-type')).toBe('image/png');
    expect(inlineRes.headers.get('content-disposition')).toContain('inline');
    expect(Buffer.from(await inlineRes.arrayBuffer()).equals(PNG_BYTES)).toBe(true);

    const downloadRes = await fetch(
      `${BASE_URL}/api/projects/${project.id}/files/${first.id}?download=1`,
      { headers: { Cookie: memberSession } },
    );
    expect(downloadRes.status).toBe(200);
    expect(downloadRes.headers.get('content-disposition')).toContain('attachment');

    const anonymousRes = await fetch(
      `${BASE_URL}/api/projects/${project.id}/files/${first.id}`,
    );
    expect(anonymousRes.status).toBe(401);

    // All team members may delete project files.
    const removedByMember = await api('DELETE', `/api/projects/${project.id}/files/${first.id}`, {
      cookie: memberSession,
    });
    expect(removedByMember.status).toBe(200);

    const missing = await fetch(`${BASE_URL}/api/projects/${project.id}/files/${first.id}`, {
      headers: { Cookie: adminSession },
    });
    expect(missing.status).toBe(404);

    await api('POST', `/api/projects/${project.id}/archive`, { cookie: adminSession, body: {} });
    const archivedUpload = await uploadFile(project.id, adminSession, PNG_BYTES);
    expect(archivedUpload.status).toBe(409);
    expect(errorCode(archivedUpload)).toBe('PROJECT_ARCHIVED');
    const archivedDelete = await api('DELETE', `/api/projects/${project.id}/files/${second.id}`, {
      cookie: adminSession,
    });
    expect(archivedDelete.status).toBe(409);
    expect(errorCode(archivedDelete)).toBe('PROJECT_ARCHIVED');
    const archivedList = await api('GET', `/api/projects/${project.id}/files`, {
      cookie: adminSession,
    });
    expect(archivedList.status).toBe(200);
    await api('POST', `/api/projects/${project.id}/restore`, { cookie: adminSession, body: {} });
  });

  test('API & UI: default project status, validation, ADMIN-only change, filter, and archive', async ({
    browser,
  }) => {
    const adminSession = withTeam(admin.cookie, team.id);
    const memberSession = withTeam(member.cookie, team.id);
    const defaultName = uniqueName('Default Status Project');
    const onHoldName = uniqueName('On Hold Status Project');
    const completedName = uniqueName('Completed Status Project');

    const invalid = await api('POST', '/api/projects', {
      cookie: adminSession,
      body: { name: uniqueName('Invalid Status Project'), status: 'ARCHIVED' },
    });
    expect(invalid.status).toBe(422);
    expect(errorCode(invalid)).toBe('VALIDATION_ERROR');
    expect(
      (invalid.json as { error?: { fields?: Record<string, string> } }).error?.fields?.status,
    ).toBeTruthy();

    const createdDefault = await api('POST', '/api/projects', {
      cookie: adminSession,
      body: { name: defaultName },
    });
    expect(createdDefault.status).toBe(201);
    const defaultProject = (
      createdDefault.json as { project: { id: string; status: string } }
    ).project;
    expect(defaultProject.status).toBe('ACTIVE');

    const createdOnHold = await api('POST', '/api/projects', {
      cookie: adminSession,
      body: { name: onHoldName, status: 'ON_HOLD' },
    });
    expect(createdOnHold.status).toBe(201);
    const onHoldProject = (createdOnHold.json as { project: { id: string; status: string } })
      .project;
    expect(onHoldProject.status).toBe('ON_HOLD');

    const memberPatch = await api('PATCH', `/api/projects/${onHoldProject.id}`, {
      cookie: memberSession,
      body: { status: 'COMPLETED' },
    });
    expect(memberPatch.status).toBe(403);

    const invalidPatch = await api('PATCH', `/api/projects/${onHoldProject.id}`, {
      cookie: adminSession,
      body: { status: 'PAUSED' },
    });
    expect(invalidPatch.status).toBe(422);
    expect(errorCode(invalidPatch)).toBe('VALIDATION_ERROR');

    const completed = await api('PATCH', `/api/projects/${onHoldProject.id}`, {
      cookie: adminSession,
      body: { status: 'COMPLETED' },
    });
    expect(completed.status).toBe(200);
    expect((completed.json as { project: { status: string } }).project.status).toBe('COMPLETED');

    const filtered = await api('GET', '/api/projects?status=COMPLETED', { cookie: adminSession });
    expect(filtered.status).toBe(200);
    const completedIds = (
      filtered.json as { projects: Array<{ id: string; status: string }> }
    ).projects;
    expect(completedIds.some((p) => p.id === onHoldProject.id)).toBe(true);
    expect(completedIds.every((p) => p.status === 'COMPLETED')).toBe(true);
    expect(completedIds.some((p) => p.id === defaultProject.id)).toBe(false);

    const badFilter = await api('GET', '/api/projects?status=NOPE', { cookie: adminSession });
    expect(badFilter.status).toBe(422);

    await createProject(admin.cookie, team.id, completedName);
    const archivedPatchTarget = await api('POST', `/api/projects/${onHoldProject.id}/archive`, {
      cookie: adminSession,
      body: {},
    });
    expect(archivedPatchTarget.status).toBe(200);
    const statusOnArchived = await api('PATCH', `/api/projects/${onHoldProject.id}`, {
      cookie: adminSession,
      body: { status: 'ACTIVE' },
    });
    expect(statusOnArchived.status).toBe(409);
    expect(errorCode(statusOnArchived)).toBe('PROJECT_ARCHIVED');
    await api('POST', `/api/projects/${onHoldProject.id}/restore`, {
      cookie: adminSession,
      body: {},
    });

    const adminContext = await browser.newContext();
    const page = await adminContext.newPage();
    await loginViaUi(page, admin.email);
    await page.goto('/projects');
    await expectAxeClean(page, 'projects page with status');

    const card = page.locator('li.card', { hasText: onHoldName });
    await expect(card).toContainText('Completed');
    await card.getByRole('button', { name: 'Edit' }).click();
    const editDialog = page.locator('dialog[open]');
    await editDialog.locator('#project-status').selectOption('CANCELLED');
    await editDialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(editDialog).toBeHidden();
    await expect(page.locator('li.card', { hasText: onHoldName })).toContainText('Cancelled');

    await page.locator('#filter-status').click();
    const statusList = page.getByRole('listbox', { name: 'Status' });
    await expect(statusList).toBeVisible();
    await expectAxeClean(page, 'projects page with status menu open');
    await page.getByRole('option', { name: 'Cancelled', exact: true }).click();
    await expect(statusList).toBeHidden();
    await expect(page.locator('#filter-status')).toContainText('Cancelled');
    await page.getByRole('button', { name: 'Filter', exact: true }).click();
    await expect(page).toHaveURL(/\/projects\?status=CANCELLED$/);
    await expect(page.locator('li.card', { hasText: onHoldName })).toBeVisible();
    await expect(page.locator('li.card', { hasText: defaultName })).toHaveCount(0);

    await page.locator('#filter-status').focus();
    await page.keyboard.press('ArrowDown');
    await expect(statusList).toBeVisible();
    await expect(page.getByRole('option', { name: 'Cancelled', exact: true })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(statusList).toBeHidden();
    await expect(page.locator('#filter-status')).toBeFocused();

    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Tab');
    await expect(statusList).toBeHidden();
    await expect(page.getByRole('button', { name: 'Filter', exact: true })).toBeFocused();

    await page.locator('#filter-status').focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Home');
    await expect(page.getByRole('option', { name: 'All statuses', exact: true })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(statusList).toBeHidden();
    await expect(page.locator('#filter-status')).toContainText('All statuses');

    await page.goto(`/projects/${onHoldProject.id}`);
    await expect(page.locator('.detail-meta')).toContainText('Cancelled');

    await page.goto('/projects');
    await page.getByRole('button', { name: 'New project' }).click();
    const createDialog = page.locator('dialog[open]');
    await expect(createDialog.locator('#project-status')).toHaveValue('ACTIVE');
    const newName = uniqueName('UI Status Project');
    await createDialog.locator('#project-name').fill(newName);
    await createDialog.locator('#project-status').selectOption('ON_HOLD');
    await createDialog.getByRole('button', { name: 'Create project' }).click();
    await expect(createDialog).toBeHidden();
    const newCard = page.locator('li.card', { hasText: newName });
    await expect(newCard).toContainText('On hold');

    await adminContext.close();
  });

  test('UI: edit project & manage project files from the details page', async ({ browser }) => {
    const project = await createProject(admin.cookie, team.id, uniqueName('UI File Project'));
    const adminContext = await browser.newContext();
    const page = await adminContext.newPage();
    await loginViaUi(page, admin.email);
    await page.goto(`/projects/${project.id}`);
    await expectAxeClean(page, 'project details');

    await page.getByRole('button', { name: 'Edit project' }).click();
    const dialog = page.locator('dialog[open]');
    await expect(dialog).toContainText('Edit project');
    await expect(dialog.locator('input[type="file"]')).toHaveCount(0);
    const newName = uniqueName('New Details Project');
    await dialog.locator('#project-name').fill(newName);
    await dialog.locator('#project-description').fill('Description from details page');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('h1')).toHaveText(newName);
    await expect(page.locator('.detail-header img')).toHaveCount(0);

    const fileSection = page.locator('section.project-files');
    await expect(fileSection).toContainText('Project files');
    await expect(fileSection).toContainText('No project files yet.');
    await fileSection.getByLabel('Upload project images').setInputFiles([
      { name: 'photo-one.png', mimeType: 'image/png', buffer: PNG_BYTES },
      { name: 'photo-two.png', mimeType: 'image/png', buffer: PNG_BYTES },
    ]);
    await expect(fileSection).toContainText('2 images selected');
    await fileSection.getByRole('button', { name: 'Upload images', exact: true }).click();
    await expect(fileSection.locator('.project-file-item')).toHaveCount(2);
    await expect(fileSection).toContainText('photo-one.png');
    await expect(fileSection).toContainText('photo-two.png');
    // No inline image preview; the file name opens the image in a new tab.
    await expect(fileSection.locator('img')).toHaveCount(0);
    const firstLink = fileSection.getByRole('link', {
      name: 'View photo-one.png in a new tab',
    });
    await expect(firstLink).toHaveText('photo-one.png');
    await expect(firstLink).toHaveAttribute('target', '_blank');
    await expect(firstLink).toHaveAttribute('rel', /noopener/);
    await expect(firstLink).toHaveAttribute('href', /\/files\//);

    // Project files do not appear as a cover on the projects list.
    await page.goto('/projects');
    const card = page.locator('li.card', { hasText: newName });
    await expect(card).toContainText('Description from details page');
    await expect(card.locator('img')).toHaveCount(0);

    await page.goto(`/projects/${project.id}`);
    const item = page.locator('.project-file-item', { hasText: 'photo-one.png' });
    await item.getByRole('button', { name: 'Delete' }).click();
    const deleteDialog = page.locator('dialog[open]');
    await expect(deleteDialog).toContainText('Delete project file?');
    await deleteDialog.getByRole('button', { name: 'Delete file' }).click();
    await expect(deleteDialog).toBeHidden();
    await expect(page.locator('.project-file-item')).toHaveCount(1);
    await expect(page.locator('section.project-files')).toContainText('photo-two.png');
    await expect(page.locator('section.project-files')).not.toContainText('photo-one.png');

    await adminContext.close();
  });
});
