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
  if (!found) throw new Error(`project ${name} not found via API`);
  return found.id;
}

async function detailPathFor(projectId: string, taskId: string): Promise<string> {
  return `/projects/${projectId}/tasks/${taskId}`;
}

test.describe('Main user flows (F3, F5–F8)', () => {
  const userIds: string[] = [];
  const teamIds: string[] = [];
  let admin: SessionUser;
  let team: TeamRef;

  test.beforeAll(async () => {
    admin = await registerUser('Flow Admin');
    userIds.push(admin.id);
    team = await createTeam(admin.cookie, uniqueName('Flow Team'));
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
    const project = await createProject(admin.cookie, team.id, uniqueName(`${prefix} Project`));
    const task = await createTask(
      admin.cookie,
      team.id,
      project.id,
      uniqueName(`${prefix} Task`),
      { description: 'E2E task description', priority: 'HIGH', ...extra },
    );
    return { project, task };
  }

  test('new project → Board → task details → checklist persists after reload', async ({ page }) => {
    await loginViaUi(page, admin.email);

    const projectName = uniqueName('UI Project');
    await page.goto('/projects');
    await page.getByRole('button', { name: 'New project' }).click();
    const dialog = page.locator('dialog[open]');
    await expect(dialog).toBeVisible();
    await dialog.locator('#project-name').fill(projectName);
    await dialog.getByRole('button', { name: 'Create project' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('link', { name: projectName })).toBeVisible();

    const projectId = await projectIdByName(admin.cookie, team.id, projectName);
    const task = await createTask(admin.cookie, team.id, projectId, uniqueName('UI Task'), {
      description: 'E2E task description',
      priority: 'HIGH',
    });

    await page.goto(`/board?project=${projectId}`);
    const cardLink = page.getByRole('link', { name: task.title });
    await expect(cardLink).toBeVisible();
    const card = page.locator(`#task-${task.id}`);
    await expect(card).not.toContainText('Checklist');

    await cardLink.click();
    await page.waitForURL(`**${await detailPathFor(projectId, task.id)}`);
    await expect(page.locator('h1')).toHaveText(task.title);
    await expect(page.getByText('No checklist items yet.')).toBeVisible();
    await expect(page.locator('.checklist-header .badge')).toHaveText('Checklist 0/0');

    // Client validation: empty submit.
    await page.getByRole('button', { name: 'Add item' }).click();
    const input = page.getByLabel('New checklist item text');
    await expect(page.getByText('Checklist item text is required.')).toBeVisible();
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(input).toBeFocused();

    await input.fill('  Prepare demo slide  ');
    await page.getByRole('button', { name: 'Add item' }).click();
    const first = page.getByRole('checkbox', { name: 'Prepare demo slide' });
    await expect(first).toBeVisible();
    await expect(first).not.toBeChecked();
    await expect(input).toHaveValue('');
    await expect(page.locator('.checklist-header .badge')).toHaveText('Checklist 0/1');

    await input.fill('Practice presentation');
    await page.getByRole('button', { name: 'Add item' }).click();
    await expect(page.getByRole('checkbox', { name: 'Practice presentation' })).toBeVisible();

    await first.check();
    await expect(page.locator('.checklist-header .badge')).toHaveText('Checklist 1/2');
    await expect(page.getByRole('progressbar', { name: 'Checklist progress' })).toHaveAttribute(
      'aria-valuenow',
      '1',
    );

    // Reorder: move the second item up, then delete the first item.
    await page.getByRole('button', { name: 'Move Practice presentation up' }).click();
    await expect(page.locator('.checklist-list .checklist-text')).toHaveText([
      'Practice presentation',
      'Prepare demo slide',
    ]);
    await page.getByRole('button', { name: 'Delete item Practice presentation' }).click();
    await expect(page.locator('.checklist-list .checklist-text')).toHaveText([
      'Prepare demo slide',
    ]);

    await page.reload();
    await expect(page.locator('h1')).toHaveText(task.title);
    await expect(page.getByRole('checkbox', { name: 'Prepare demo slide' })).toBeChecked();
    await expect(page.locator('.checklist-header .badge')).toHaveText('Checklist 1/1');

    await expectAxeClean(page, 'task details');
    await page.getByRole('link', { name: 'Back to project' }).click();
    await page.waitForURL(`**/projects/${projectId}`);
    await expect(page.locator(`#task-${task.id}`)).toContainText('Checklist 1/1');
  });

  test('comments: validation, literal text (no XSS), cancel delete, then delete', async ({ page }) => {
    const { project, task } = await freshTask('Comment');
    await loginViaUi(page, admin.email);
    await page.goto(await detailPathFor(project.id, task.id));

    await expect(page.getByText('No comments yet.')).toBeVisible();
    const textarea = page.getByLabel('Write a comment');
    await page.getByRole('button', { name: 'Send comment' }).click();
    await expect(page.getByText('Comment text is required.')).toBeVisible();
    await expect(textarea).toHaveAttribute('aria-invalid', 'true');

    await textarea.fill('  Ready to present  ');
    await page.getByRole('button', { name: 'Send comment' }).click();
    await expect(page.locator('.comment-item')).toHaveCount(1);
    await expect(page.locator('.comment-item .comment-text')).toHaveText(
      'Ready to present',
    );
    await expect(page.locator('.comment-summary')).toHaveText('1 comment');
    await expect(textarea).toHaveValue('');

    const literal = '<script>window.__xss = 1</script> Hello <b>bold</b>';
    await textarea.fill(literal);
    await page.getByRole('button', { name: 'Send comment' }).click();
    await expect(page.locator('.comment-item')).toHaveCount(2);
    await expect(page.locator('.comment-item .comment-text').nth(1)).toHaveText(literal);
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
    await expect(page.locator('.comment-item b')).toHaveCount(0);

    // Cancelling delete does not change the list.
    const deleteButton = page.getByRole('button', { name: /^Delete comment from Flow Admin/ });
    await expect(deleteButton).toHaveCount(2);
    await deleteButton.first().click();
    const dialog = page.locator('dialog[open]');
    await expect(dialog.getByRole('heading', { name: 'Delete comment?' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.locator('.comment-item')).toHaveCount(2);

    // Confirm delete.
    await deleteButton.first().click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Delete comment', exact: true }).click();
    await expect(page.locator('.comment-item')).toHaveCount(1);
    await expect(page.locator('.comment-item .comment-text')).toHaveText(literal);
    await expect(page.locator('.comment-summary')).toHaveText('1 comment');

    await page.reload();
    await expect(page.locator('.comment-item')).toHaveCount(1);
    await expect(page.locator('.comment-item .comment-text')).toHaveText(literal);
    await expectAxeClean(page, 'task details with comments');
  });

  test('mobile 390px: no overflow, touch targets ≥44px, axe clean; archived project read-only', async ({
    page,
  }) => {
    const { project, task } = await freshTask('Mobile');
    const itemId = await api('POST', `/api/tasks/${task.id}/checklist`, {
      cookie: withTeam(admin.cookie, team.id),
      body: { content: 'Mobile checklist item' },
    });
    expect(itemId.status).toBe(201);
    await api('POST', `/api/tasks/${task.id}/comments`, {
      cookie: withTeam(admin.cookie, team.id),
      body: { body: 'Mobile comment' },
    });

    await loginViaUi(page, admin.email);

    // Task details at 390px.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(await detailPathFor(project.id, task.id));
    await expect(page.locator('h1')).toHaveText(task.title);
    await expectNoHorizontalOverflow(page);
    await expectAxeClean(page, 'task details mobile');

    const smallTargets = await page.evaluate(() => {
      const out: string[] = [];
      const selector =
        'main button, main a.button, main .checklist-check, main input.form-input, main textarea, main a.task-title-link';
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
    expect(smallTargets, 'touch targets <44px on mobile details').toEqual([]);

    // Board at 390px: columns may scroll horizontally inside .board, page does not overflow.
    await page.goto(`/board?project=${project.id}`);
    await expect(page.getByRole('link', { name: task.title })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await expectAxeClean(page, 'board mobile');
    await page.screenshot({ path: 'test-results/board-390.png', fullPage: true });

    // Archived project: ADMIN is read-only in the UI.
    const archive = await api('POST', `/api/projects/${project.id}/archive`, {
      cookie: withTeam(admin.cookie, team.id),
      body: {},
    });
    expect(archive.status).toBe(200);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(await detailPathFor(project.id, task.id));
    await expect(page.getByText('Archived · read only')).toBeVisible();
    await expect(page.getByText('Project archived. Checklist is read-only.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add item' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Send comment' })).toHaveCount(0);
    await expect(page.getByRole('checkbox').first()).toBeDisabled();
    await expect(page.getByRole('button', { name: /^Delete comment from/ })).toHaveCount(0);
    await expectAxeClean(page, 'archived task details');

    const restore = await api('POST', `/api/projects/${project.id}/restore`, {
      cookie: withTeam(admin.cookie, team.id),
      body: {},
    });
    expect(restore.status).toBe(200);
  });

  test('member can comment and only sees the delete button for their own comment', async ({
    page,
    browser,
  }) => {
    const member = await registerUser('Flow Member');
    userIds.push(member.id);
    await addMembership(team.id, member.id, 'MEMBER');

    const { project, task } = await freshTask('Role');
    const adminComment = await api('POST', `/api/tasks/${task.id}/comments`, {
      cookie: withTeam(admin.cookie, team.id),
      body: { body: 'Admin comment' },
    });
    const adminCommentId = (adminComment.json as { comment?: { id: string } } | null)?.comment?.id;
    expect(adminCommentId).toBeTruthy();

    await loginViaUi(page, admin.email);
    await page.goto(await detailPathFor(project.id, task.id));
    await expect(page.getByRole('button', { name: /^Delete comment from Flow Admin/ })).toHaveCount(1);

    const memberContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const memberPage = await memberContext.newPage();
    try {
      await loginViaUi(memberPage, member.email);
      await memberPage.goto(await detailPathFor(project.id, task.id));
      await expect(memberPage.getByText('Admin comment')).toBeVisible();
      await expect(memberPage.getByRole('button', { name: /^Delete comment from/ })).toHaveCount(0);

      await memberPage.getByLabel('Write a comment').fill('Member comment');
      await memberPage.getByRole('button', { name: 'Send comment' }).click();
      await expect(memberPage.getByText('Member comment')).toBeVisible();
      const ownDelete = memberPage.getByRole('button', { name: /^Delete comment from Flow Member/ });
      await expect(ownDelete).toHaveCount(1);

      // A member cannot delete an admin comment via the API directly.
      const forbidden = await api('DELETE', `/api/tasks/${task.id}/comments/${adminCommentId}`, {
        cookie: withTeam(member.cookie, team.id),
      });
      expect(forbidden.status).toBe(403);
      expect(errorCode(forbidden)).toBe('FORBIDDEN');
    } finally {
      await memberContext.close();
    }

    // Admin may delete a member comment.
    const list = await api('GET', `/api/tasks/${task.id}/comments`, {
      cookie: withTeam(admin.cookie, team.id),
    });
    const comments = (list.json as { comments?: Array<{ id: string; author: { name: string } }> } | null)
      ?.comments;
    const memberComment = comments?.find((c) => c.author.name === 'Flow Member');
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
