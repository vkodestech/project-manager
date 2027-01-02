import { expect, test } from '@playwright/test';
import {
  BASE_URL,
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

const pdf = { name: 'summary.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7\n%%EOF') };

function upload(taskId: string, cookie: string, origin = BASE_URL) {
  const body = new FormData();
  body.append('file', new Blob([pdf.buffer], { type: pdf.mimeType }), pdf.name);
  return fetch(`${BASE_URL}/api/tasks/${taskId}/files`, {
    method: 'POST', headers: { Cookie: cookie, Origin: origin }, body,
  });
}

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
  if (!found) throw new Error('project not found in list');
  return found;
}

test.describe('Tasks & Board (F5, F6)', () => {
  const userIds: string[] = [];
  const teamIds: string[] = [];
  let admin: SessionUser;
  let member: SessionUser;
  let outsider: SessionUser;
  let team: TeamRef;
  let outsiderTeam: TeamRef;

  test.beforeAll(async () => {
    admin = await registerUser('Task Admin');
    member = await registerUser('Task Member');
    outsider = await registerUser('Task Outsider');
    userIds.push(admin.id, member.id, outsider.id);
    team = await createTeam(admin.cookie, uniqueName('Task Team'));
    outsiderTeam = await createTeam(outsider.cookie, uniqueName('Other Task Team'));
    teamIds.push(team.id, outsiderTeam.id);
    await addMembership(team.id, member.id, 'MEMBER');
  });

  test.afterAll(async () => {
    await cleanupTestData(teamIds, userIds);
    await closeDb();
  });

  test('API: task validation, assignee must be a team member, update details', async () => {
    const adminSession = withTeam(admin.cookie, team.id);
    const memberSession = withTeam(member.cookie, team.id);
    const project = await createProject(admin.cookie, team.id, uniqueName('Task Validation Project'));
    const url = `/api/projects/${project.id}/tasks`;

    const cases: Array<[string, Record<string, unknown>, string, string]> = [
      ['empty title', { title: '   ' }, 'title', 'Task title is required.'],
      ['title >200', { title: 'x'.repeat(201) }, 'title', 'Task title must be at most 200 characters.'],
      ['invalid priority', { title: 'Valid', priority: 'EXTREME' }, 'priority', 'Unknown task priority.'],
      ['invalid status', { title: 'Valid', status: 'ARCHIVED' }, 'status', 'Unknown task status.'],
      [
        'invalid due date',
        { title: 'Valid', dueDate: '2026-02-30' },
        'dueDate',
        'Invalid due date (use YYYY-MM-DD format).',
      ],
      [
        'wrong due date format',
        { title: 'Valid', dueDate: 'tomorrow' },
        'dueDate',
        'Invalid due date (use YYYY-MM-DD format).',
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
      body: { title: 'Outside team assignee', assigneeId: outsider.id },
    });
    expect(outsiderAssignee.status).toBe(422);
    expect(errorCode(outsiderAssignee)).toBe('VALIDATION_ERROR');
    expect(
      (outsiderAssignee.json as { error?: { fields?: Record<string, string> } }).error?.fields
        ?.assigneeId,
    ).toBe('The assignee must be a member of this team.');

    // Team members may create tasks; a team-member assignee and an overdue due date are allowed.
    const created = await api('POST', url, {
      cookie: memberSession,
      body: {
        title: '  Member Task  ',
        description: 'Description',
        priority: 'HIGH',
        assigneeId: member.id,
        dueDate: '2020-01-01',
      },
    });
    expect(created.status).toBe(201);
    const task = (created.json as { task: BoardTaskJson }).task;
    expect(task.title).toBe('Member Task');
    expect(task.status).toBe('TODO');
    expect(task.priority).toBe('HIGH');
    expect(task.assignee?.id).toBe(member.id);
    expect(task.dueDate).toBe('2020-01-01');
    expect(task.version).toBe(0);
    expect(task.position).toBe(0);

    const patch = await api('PATCH', `/api/tasks/${task.id}`, {
      cookie: memberSession,
      body: {
        title: 'Updated Task',
        description: null,
        priority: 'URGENT',
        assigneeId: null,
        dueDate: null,
      },
    });
    expect(patch.status).toBe(200);
    const updated = (patch.json as { task: BoardTaskJson }).task;
    expect(updated.title).toBe('Updated Task');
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
    ).toBe('The assignee must be a member of this team.');
  });

  test('API: move with version, position order, 409 conflict, cascade delete + progress', async () => {
    const adminSession = withTeam(admin.cookie, team.id);
    const project = await createProject(admin.cookie, team.id, uniqueName('Move Project'));
    const a = await createTask(admin.cookie, team.id, project.id, 'Task A');
    const b = await createTask(admin.cookie, team.id, project.id, 'Task B');
    const c = await createTask(admin.cookie, team.id, project.id, 'Task C');

    let tasks = await boardTasks(admin.cookie, team.id, project.id);
    expect(tasks.map((t) => t.id)).toEqual([a.id, b.id, c.id]);
    expect(tasks.map((t) => t.position)).toEqual([0, 1, 2]);

    const cTask = tasks.find((t) => t.id === c.id);
    if (!cTask) throw new Error('Task C is missing');

    // Move C to the first position in the TODO column.
    const moveC = await api('POST', `/api/tasks/${c.id}/move`, {
      cookie: adminSession,
      body: { status: 'TODO', position: 0, version: cTask.version },
    });
    expect(moveC.status).toBe(200);
    expect((moveC.json as { task: BoardTaskJson }).task.version).toBe(cTask.version + 1);

    tasks = await boardTasks(admin.cookie, team.id, project.id);
    expect(tasks.filter((t) => t.status === 'TODO').map((t) => t.id)).toEqual([c.id, a.id, b.id]);
    expect(tasks.filter((t) => t.status === 'TODO').map((t) => t.position)).toEqual([0, 1, 2]);

    // Stale version is rejected with 409.
    const stale = await api('POST', `/api/tasks/${c.id}/move`, {
      cookie: adminSession,
      body: { status: 'DONE', position: 0, version: cTask.version },
    });
    expect(stale.status).toBe(409);
    expect(errorCode(stale)).toBe('VERSION_CONFLICT');

    // Move across columns.
    const aTask = tasks.find((t) => t.id === a.id);
    if (!aTask) throw new Error('Task A is missing');
    const moveA = await api('POST', `/api/tasks/${a.id}/move`, {
      cookie: adminSession,
      body: { status: 'IN_PROGRESS', position: 0, version: aTask.version },
    });
    expect(moveA.status).toBe(200);
    const aMoved = (moveA.json as { task: BoardTaskJson }).task;
    expect(aMoved.status).toBe('IN_PROGRESS');
    expect(aMoved.position).toBe(0);

    const moveADone = await api('POST', `/api/tasks/${a.id}/move`, {
      cookie: adminSession,
      body: { status: 'DONE', position: 0, version: aMoved.version },
    });
    expect(moveADone.status).toBe(200);

    const invalidMove = await api('POST', `/api/tasks/${a.id}/move`, {
      cookie: adminSession,
      body: { status: 'NOPE', version: 2 },
    });
    expect(invalidMove.status).toBe(422);
    expect(errorCode(invalidMove)).toBe('VALIDATION_ERROR');

    const missingVersion = await api('POST', `/api/tasks/${a.id}/move`, {
      cookie: adminSession,
      body: { status: 'TODO' },
    });
    expect(missingVersion.status).toBe(422);
    expect(errorCode(missingVersion)).toBe('VALIDATION_ERROR');

    // Add task D to TODO, then delete B which has checklist items and comments.
    const d = await createTask(admin.cookie, team.id, project.id, 'Task D');
    await createChecklistItem(admin.cookie, team.id, b.id, 'Item to be deleted');
    await createComment(admin.cookie, team.id, b.id, 'Comment to be deleted');
    expect((await upload(b.id, adminSession)).status).toBe(201);
    expect(await taskChildCounts(b.id)).toEqual({ checklist: 1, comments: 1, files: 1 });

    const del = await api('DELETE', `/api/tasks/${b.id}`, { cookie: adminSession });
    expect(del.status).toBe(200);
    expect((del.json as { ok: boolean; id: string }).id).toBe(b.id);
    expect(await taskChildCounts(b.id)).toEqual({ checklist: 0, comments: 0, files: 0 });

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

  test('API: attachments are scoped per task, team, and archive status', async () => {
    const cookie = withTeam(admin.cookie, team.id);
    const members = withTeam(member.cookie, team.id);
    const outsiderSession = withTeam(outsider.cookie, outsiderTeam.id);
    const project = await createProject(admin.cookie, team.id, uniqueName('Attachments'));
    const a = await createTask(admin.cookie, team.id, project.id, 'A');
    const b = await createTask(admin.cookie, team.id, project.id, 'B');
    const path = `/api/tasks/${a.id}/files`;
    expect((await upload(a.id, outsiderSession)).status).toBe(404);
    expect((await upload(a.id, cookie, 'https://outsider.invalid')).status).toBe(403);
    const saved = await upload(a.id, members);
    expect(saved.status).toBe(201);
    const list = await api('GET', path, { cookie });
    const { files } = list.json as { files: { id: string }[] };
    expect(files).toHaveLength(1);
    if (!files[0]) throw new Error('Attachment not found');
    expect(files[0]).not.toHaveProperty('data');
    const url = `${path}/${files[0].id}`;
    for (const method of ['GET', 'DELETE']) {
      expect((await api(method, url, { cookie: outsiderSession })).status).toBe(404);
      expect((await api(method, `/api/tasks/${b.id}/files/${files[0].id}`, { cookie })).status).toBe(404);
    }
    expect((await api('GET', url)).status).toBe(401);
    const res = await api('GET', url, { cookie });
    expect(res.text).toBe(pdf.buffer.toString());
    expect(res.headers.get('content-disposition')).toContain('attachment');
    const batch = new FormData();
    for (let i = 0; i < 8; i++) batch.append('file', new Blob([pdf.buffer]), `${i}.pdf`);
    const uploaded = await fetch(BASE_URL + path, {
      method: 'POST', headers: { Cookie: cookie, Origin: BASE_URL }, body: batch,
    });
    expect(uploaded.status).toBe(201);
    const concurrent = await Promise.all([upload(a.id, members), upload(a.id, cookie)]);
    expect(concurrent.map((item) => item.status).sort()).toEqual([201, 422]);
    expect((await taskChildCounts(a.id)).files).toBe(10);
    await api('POST', `/api/projects/${project.id}/archive`, { cookie, body: {} });
    expect((await api('GET', url, { cookie: members })).status).toBe(404);
    expect((await api('GET', url, { cookie })).status).toBe(200);
    expect((await api('DELETE', url, { cookie })).status).toBe(409);
    expect((await upload(a.id, cookie)).status).toBe(409);
  });

  test('UI: attachments when adding, editing, and on task details', async ({ page }) => {
    const project = await createProject(admin.cookie, team.id, uniqueName('Board Attachments'));
    await loginViaUi(page, admin.email);
    await page.goto(`/board?project=${project.id}`);
    await page.locator('#add-TODO').click();
    const dialog = page.locator('dialog[open]');
    await dialog.locator('#task-title').fill('File task');
    const input = dialog.getByLabel('Task attachments (optional)');
    await input.setInputFiles([pdf, { ...pdf, buffer: Buffer.from('not a PDF') }]);
    await dialog.getByRole('button', { name: 'Add task' }).click();
    await expect(dialog.getByText(/format/i).first()).toBeVisible();
    expect(await boardTasks(admin.cookie, team.id, project.id)).toHaveLength(0);
    await input.setInputFiles(pdf);
    await dialog.getByRole('button', { name: 'Add task' }).click();
    const card = page.locator('article', { hasText: 'File task' });
    await expect(card).toContainText('1 attachment');
    await card.getByRole('button', { name: 'Edit', exact: true }).click();
    await input.setInputFiles({ ...pdf, name: 'extra.pdf' });
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(card).toContainText('2 attachments');
    await card.getByRole('link', { name: 'File task' }).click();
    const panel = page.getByRole('region', { name: 'Task attachments' });
    await expect(panel).toContainText('extra.pdf');
    await panel.getByLabel('Choose files').setInputFiles({
      name: 'photo.png', mimeType: 'image/png',
      buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64'),
    });
    await panel.getByRole('button', { name: 'Upload attachments' }).click();
    await expect(panel.getByRole('img', { name: 'photo.png' })).toBeVisible();
    await page.reload();
    await expect(panel.getByRole('listitem')).toHaveCount(3);
    const item = panel.getByRole('listitem').filter({ hasText: pdf.name });
    const download = page.waitForEvent('download');
    await item.getByRole('link', { name: /Download/ }).click();
    expect((await download).suggestedFilename()).toBe(pdf.name);
    await item.getByRole('button', { name: /Delete/ }).click();
    await dialog.getByRole('button', { name: 'Delete attachment' }).click();
    await expect(item).toHaveCount(0);
    await page.setViewportSize({ width: 390, height: 844 });
    await expectNoHorizontalOverflow(page);
    await expectAxeClean(page, 'task attachments');
  });

  test('UI: add with validation, move, edit, reorder, keyboard, conflict, delete, mobile', async ({
    browser,
  }) => {
    const project: ProjectRef = await createProject(
      admin.cookie,
      team.id,
      uniqueName('Board UI Project'),
    );
    await createTask(admin.cookie, team.id, project.id, 'Task One');
    await createTask(admin.cookie, team.id, project.id, 'Task Two');
    await createTask(admin.cookie, team.id, project.id, 'Task Three', { status: 'IN_PROGRESS' });

    const context = await browser.newContext();
    const page = await context.newPage();
    await loginViaUi(page, admin.email);
    await page.goto(`/board?project=${project.id}`);
    await expect(page.getByRole('region', { name: `Project board ${project.name}` })).toBeVisible();
    await expectAxeClean(page, 'board page');

    // Add task: an empty submit shows the server validation error.
    await page.locator('#add-TODO').click();
    const addDialog = page.locator('dialog[open]');
    await expect(addDialog).toContainText('Add task');
    await addDialog.getByRole('button', { name: 'Add task', exact: true }).click();
    await expect(addDialog.getByText('Task title is required.')).toBeVisible();
    await expect(addDialog.locator('#task-title')).toHaveAttribute('aria-invalid', 'true');

    await addDialog.locator('#task-title').fill('New UI Task');
    await addDialog.locator('#task-description').fill('UI description');
    await addDialog.locator('#task-priority').selectOption('HIGH');
    await addDialog.locator('#task-due').fill('2020-01-01');
    await addDialog.locator('#task-assignee').selectOption(member.id);
    await addDialog.getByRole('button', { name: 'Add task', exact: true }).click();
    await expect(addDialog).toBeHidden();

    const todoSection = page.locator('section[data-status="TODO"]');
    const newCard = todoSection.locator('article', { hasText: 'New UI Task' });
    await expect(newCard).toBeVisible();
    await expect(newCard.locator('.task-due.overdue')).toContainText('Overdue');
    await expect(newCard).toContainText(member.name);

    // Move column via the "Move to" menu.
    await newCard.getByLabel('Move New UI Task to column').click();
    await page.getByRole('option', { name: 'Done', exact: true }).click();
    const doneSection = page.locator('section[data-status="DONE"]');
    await expect(doneSection.locator('article', { hasText: 'New UI Task' })).toBeVisible();
    await expect(doneSection.locator('.column-count')).toContainText('1');

    // Edit the title via the edit dialog.
    await doneSection
      .locator('article', { hasText: 'New UI Task' })
      .getByRole('button', { name: 'Edit', exact: true })
      .click();
    const editDialog = page.locator('dialog[open]');
    await expect(editDialog).toContainText('Edit task');
    await editDialog.locator('#task-title').fill('Updated UI Task');
    await editDialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(editDialog).toBeHidden();
    await expect(doneSection.locator('article', { hasText: 'Updated UI Task' })).toBeVisible();

    // Reorder with the Move up button, then with ArrowDown/ArrowRight keys.
    await page.reload();
    const todoCardTwo = page.locator('section[data-status="TODO"] article', { hasText: 'Task Two' });
    await todoCardTwo.getByRole('button', { name: 'Move up', exact: true }).click();
    await expect(
      page.locator('section[data-status="TODO"] .column-list .task-title'),
    ).toHaveText(['Task Two', 'Task One']);

    await page.reload();
    const cardTwo = page.locator('section[data-status="TODO"] article', { hasText: 'Task Two' });
    await cardTwo.focus();
    await page.keyboard.press('ArrowDown');
    await expect(
      page.locator('section[data-status="TODO"] .column-list .task-title'),
    ).toHaveText(['Task One', 'Task Two']);
    await expect(
      page.locator('section[data-status="TODO"] article', { hasText: 'Task Two' }),
    ).toBeFocused();

    await page.keyboard.press('ArrowRight');
    await expect(
      page.locator('section[data-status="IN_PROGRESS"] article', { hasText: 'Task Two' }),
    ).toBeVisible();

    // Version conflict: change the task via API in the background, then use stale UI actions.
    const staleTitle = uniqueName('Task One Server');
    const currentTasks = await boardTasks(admin.cookie, team.id, project.id);
    const one = currentTasks.find((t) => t.title === 'Task One');
    if (!one) throw new Error('Task One not found');
    const serverPatch = await api('PATCH', `/api/tasks/${one.id}`, {
      cookie: withTeam(admin.cookie, team.id),
      body: { title: staleTitle },
    });
    expect(serverPatch.status).toBe(200);

    const staleCard = page.locator('article', { hasText: 'Task One' });
    await staleCard.getByLabel('Move Task One to column').click();
    await page.getByRole('option', { name: 'Done', exact: true }).click();
    const conflictAlert = page.locator('.form-alert.error[role="alert"]');
    await expect(conflictAlert).toContainText('Board refreshed with the latest data');
    await expect(page.locator('article', { hasText: staleTitle })).toBeVisible();

    // Delete: cancel leaves data unchanged, confirm deletes and recalculates progress.
    const beforeDelete = await projectSummary(admin.cookie, team.id, project.id);
    const deleteButton = page.getByRole('button', { name: `Delete task ${staleTitle}` });
    await deleteButton.click();
    const deleteDialog = page.locator('dialog[open]');
    await expect(deleteDialog).toContainText('Delete task?');
    await expect(deleteDialog).toContainText(staleTitle);
    await expect(deleteDialog).toContainText('checklist and comments');
    await deleteDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(deleteDialog).toBeHidden();
    await expect(page.locator('article', { hasText: staleTitle })).toBeVisible();

    await deleteButton.click();
    const deleteDialog2 = page.locator('dialog[open]');
    await deleteDialog2.getByRole('button', { name: 'Delete task', exact: true }).click();
    await expect(deleteDialog2).toBeHidden();
    await expect(page.locator('article', { hasText: staleTitle })).toHaveCount(0);
    await expect
      .poll(async () => (await projectSummary(admin.cookie, team.id, project.id)).taskTotal)
      .toBe(beforeDelete.taskTotal - 1);

    // Narrow screen: columns can scroll horizontally without page overflow.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/board?project=${project.id}`);
    await expect(page.getByRole('region', { name: `Project board ${project.name}` })).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await context.close();
  });
});
