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
  loginViaUi,
  registerUser,
  uniqueName,
  withTeam,
  type SessionUser,
  type TeamRef,
} from './helpers';

test.describe('Workspace management: rename, delete, permissions', () => {
  const userIds: string[] = [];
  const teamIds: string[] = [];

  test.afterAll(async () => {
    await cleanupTestData(teamIds, userIds);
    await closeDb();
  });

  async function setupTeam(prefix: string): Promise<{
    admin: SessionUser;
    member: SessionUser;
    team: TeamRef;
  }> {
    const admin = await registerUser(`${prefix} Admin`);
    const member = await registerUser(`${prefix} Member`);
    userIds.push(admin.id, member.id);
    const team = await createTeam(admin.cookie, uniqueName(`${prefix} Workspace`));
    teamIds.push(team.id);
    await addMembership(team.id, member.id, 'MEMBER');
    return { admin, member, team };
  }

  test('API: admin renames workspace; member/outsider/CSRF/validation are rejected', async () => {
    const { admin, member, team } = await setupTeam('Rename');
    const outsider = await registerUser('Rename Outsider');
    userIds.push(outsider.id);
    const outsiderTeam = await createTeam(outsider.cookie, uniqueName('Rename Outsider Workspace'));
    teamIds.push(outsiderTeam.id);

    const adminSession = withTeam(admin.cookie, team.id);
    const memberSession = withTeam(member.cookie, team.id);

    const unauth = await api('PATCH', '/api/teams', { body: { name: 'No session' } });
    expect(unauth.status).toBe(401);
    expect(errorCode(unauth)).toBe('UNAUTHENTICATED');

    const memberRename = await api('PATCH', '/api/teams', {
      cookie: memberSession,
      body: { name: 'Member rename' },
    });
    expect(memberRename.status).toBe(403);
    expect(errorCode(memberRename)).toBe('FORBIDDEN');

    const memberDelete = await api('DELETE', '/api/teams', { cookie: memberSession });
    expect(memberDelete.status).toBe(403);
    expect(errorCode(memberDelete)).toBe('FORBIDDEN');

    // A forged active-team cookie for a team the user does not belong to is rejected.
    const forgedSession = withTeam(outsider.cookie, team.id);
    const outsiderRename = await api('PATCH', '/api/teams', {
      cookie: forgedSession,
      body: { name: 'Taken over' },
    });
    expect(outsiderRename.status).toBe(404);
    expect(errorCode(outsiderRename)).toBe('TEAM_NOT_FOUND');
    const outsiderDelete = await api('DELETE', '/api/teams', { cookie: forgedSession });
    expect(outsiderDelete.status).toBe(404);
    expect(errorCode(outsiderDelete)).toBe('TEAM_NOT_FOUND');

    const csrfPatch = await api('PATCH', '/api/teams', {
      cookie: adminSession,
      body: { name: 'CSRF rename' },
      origin: 'http://evil.example',
    });
    expect(csrfPatch.status).toBe(403);
    expect(errorCode(csrfPatch)).toBe('CSRF_REJECTED');
    const csrfDelete = await api('DELETE', '/api/teams', {
      cookie: adminSession,
      origin: null,
    });
    expect(csrfDelete.status).toBe(403);
    expect(errorCode(csrfDelete)).toBe('CSRF_REJECTED');

    const invalidBody = await api('PATCH', '/api/teams', {
      cookie: adminSession,
      body: [],
    });
    expect(invalidBody.status).toBe(400);
    expect(errorCode(invalidBody)).toBe('INVALID_BODY');

    const emptyName = await api('PATCH', '/api/teams', {
      cookie: adminSession,
      body: { name: '   ' },
    });
    expect(emptyName.status).toBe(422);
    expect(errorCode(emptyName)).toBe('VALIDATION_ERROR');
    expect(
      (emptyName.json as { error?: { fields?: Record<string, string> } }).error?.fields?.name,
    ).toBe('Team name is required.');

    const longName = await api('PATCH', '/api/teams', {
      cookie: adminSession,
      body: { name: 'x'.repeat(81) },
    });
    expect(longName.status).toBe(422);
    expect(errorCode(longName)).toBe('VALIDATION_ERROR');

    const newName = uniqueName('Renamed Workspace');
    const renamed = await api('PATCH', '/api/teams', {
      cookie: adminSession,
      body: { name: `  ${newName}   Team  ` },
    });
    expect(renamed.status).toBe(200);
    const renamedTeam = (
      renamed.json as { team: { id: string; name: string; role: string } }
    ).team;
    expect(renamedTeam.id).toBe(team.id);
    expect(renamedTeam.name).toBe(`${newName} Team`);
    expect(renamedTeam.role).toBe('ADMIN');

    // All members see the new name in their workspace list; the original team still exists.
    const memberTeams = await api('GET', '/api/teams', { cookie: memberSession });
    expect(memberTeams.status).toBe(200);
    expect(memberTeams.text).toContain(`${newName} Team`);
  });

  test('API: admin deletes workspace, cascades data, and switches to the next workspace', async () => {
    const admin = await registerUser('Delete Admin');
    const member = await registerUser('Delete Member');
    userIds.push(admin.id, member.id);

    const keepTeam = await createTeam(admin.cookie, uniqueName('Keep Workspace'));
    const deleteTeam = await createTeam(admin.cookie, uniqueName('Delete Workspace'));
    teamIds.push(keepTeam.id, deleteTeam.id);
    await addMembership(deleteTeam.id, member.id, 'MEMBER');

    const project = await createProject(admin.cookie, deleteTeam.id, uniqueName('Delete Project'));
    const task = await createTask(admin.cookie, deleteTeam.id, project.id, uniqueName('Delete Task'));
    await createChecklistItem(admin.cookie, deleteTeam.id, task.id, 'Delete checklist item');
    await createComment(admin.cookie, deleteTeam.id, task.id, 'Delete comment');

    const deleteSession = withTeam(admin.cookie, deleteTeam.id);
    const memberSession = withTeam(member.cookie, deleteTeam.id);

    const memberAttempt = await api('DELETE', '/api/teams', { cookie: memberSession });
    expect(memberAttempt.status).toBe(403);
    expect(errorCode(memberAttempt)).toBe('FORBIDDEN');

    const deleted = await api('DELETE', '/api/teams', { cookie: deleteSession });
    expect(deleted.status).toBe(200);
    const body = deleted.json as {
      ok: boolean;
      deletedTeamId: string;
      nextTeamId: string | null;
    };
    expect(body.ok).toBe(true);
    expect(body.deletedTeamId).toBe(deleteTeam.id);
    expect(body.nextTeamId).toBe(keepTeam.id);

    const setCookies = deleted.headers.getSetCookie();
    expect(setCookies.some((line) => line.startsWith(`pm_team=${keepTeam.id};`))).toBe(true);

    // Deleted workspace and its resources are gone for everyone.
    const oldTeamAccess = await api('GET', '/api/projects', { cookie: deleteSession });
    expect(oldTeamAccess.status).toBe(404);
    expect(errorCode(oldTeamAccess)).toBe('TEAM_NOT_FOUND');
    const memberAccess = await api('GET', '/api/teams', { cookie: member.cookie });
    expect(memberAccess.status).toBe(200);
    expect((memberAccess.json as { teams: unknown[] }).teams).toEqual([]);

    const adminTeams = await api('GET', '/api/teams', { cookie: admin.cookie });
    expect(adminTeams.status).toBe(200);
    const teams = (adminTeams.json as { teams: Array<{ teamId: string }> }).teams;
    expect(teams.map((item) => item.teamId)).toEqual([keepTeam.id]);

    // Deleting the final workspace clears the active team cookie.
    const soloAdmin = await registerUser('Solo Delete Admin');
    userIds.push(soloAdmin.id);
    const soloTeam = await createTeam(soloAdmin.cookie, uniqueName('Solo Workspace'));
    teamIds.push(soloTeam.id);
    const lastDelete = await api('DELETE', '/api/teams', {
      cookie: withTeam(soloAdmin.cookie, soloTeam.id),
    });
    expect(lastDelete.status).toBe(200);
    expect((lastDelete.json as { nextTeamId: string | null }).nextTeamId).toBeNull();
    expect(
      lastDelete.headers
        .getSetCookie()
        .some((line) => /^pm_team=;/.test(line) || /^pm_team=$/.test(line.split(';')[0] ?? '')),
    ).toBe(true);
    const noTeams = await api('GET', '/api/teams', { cookie: soloAdmin.cookie });
    expect(noTeams.status).toBe(200);
    expect((noTeams.json as { teams: unknown[]; activeTeamId: string | null }).teams).toEqual([]);
    expect((noTeams.json as { activeTeamId: string | null }).activeTeamId).toBeNull();
  });

  test('UI: admin renames workspace with validation; member sees read-only settings', async ({
    browser,
  }) => {
    const { admin, member, team } = await setupTeam('UI Rename');
    const adminContext = await browser.newContext();
    const memberContext = await browser.newContext();
    try {
      const adminPage = await adminContext.newPage();
      await loginViaUi(adminPage, admin.email);

      // Discoverable from the workspace picker in the shell.
      await adminPage.goto('/projects');
      await adminPage.locator('.side-desktop .workspace-trigger').click();
      await adminPage.getByRole('link', { name: 'Manage workspace' }).click();
      await adminPage.waitForURL('**/workspace');
      await expect(adminPage.getByRole('heading', { level: 1, name: 'Manage workspace' })).toBeVisible();
      await expect(adminPage.getByText(team.name).first()).toBeVisible();

      const nameInput = adminPage.getByLabel('Workspace name');
      await expect(nameInput).toHaveValue(team.name);

      // Client-side validation rejects an empty name without calling the API.
      await nameInput.fill('   ');
      await adminPage.getByRole('button', { name: 'Save changes' }).click();
      await expect(adminPage.getByText('Team name is required.')).toBeVisible();
      await expect(nameInput).toHaveAttribute('aria-invalid', 'true');

      const renamed = uniqueName('UI Renamed');
      await nameInput.fill(`  ${renamed}   Workspace  `);
      await adminPage.getByRole('button', { name: 'Save changes' }).click();
      await expect(adminPage.locator('.form-alert.success')).toHaveText(
        `Workspace name updated to ${renamed} Workspace.`,
      );
      await expect(nameInput).toHaveValue(`${renamed} Workspace`);
      await expect(adminPage.locator('.side-desktop .workspace-trigger')).toContainText(
        `${renamed} Workspace`,
      );

      await adminPage.reload();
      await expect(adminPage.getByLabel('Workspace name')).toHaveValue(`${renamed} Workspace`);

      const memberPage = await memberContext.newPage();
      await loginViaUi(memberPage, member.email);
      await memberPage.goto('/workspace');
      await expect(memberPage.getByRole('heading', { level: 1, name: 'Manage workspace' })).toBeVisible();
      await expect(memberPage.getByText(`${renamed} Workspace`).first()).toBeVisible();
      await expect(memberPage.getByText('Only workspace admins can change these settings.')).toBeVisible();
      await expect(memberPage.getByLabel('Workspace name')).toHaveCount(0);
      await expect(memberPage.getByRole('button', { name: 'Save changes', exact: true })).toHaveCount(0);
      await expect(
        memberPage.getByRole('button', { name: 'Delete workspace', exact: true }),
      ).toHaveCount(0);
    } finally {
      await adminContext.close();
      await memberContext.close();
    }
  });

  test('UI: admin confirms deletion in a dialog and is redirected to Projects', async ({
    browser,
  }) => {
    const admin = await registerUser('UI Delete Admin');
    userIds.push(admin.id);
    const team = await createTeam(admin.cookie, uniqueName('UI Delete Workspace'));
    teamIds.push(team.id);

    const context = await browser.newContext();
    try {
      const page = await context.newPage();
      await loginViaUi(page, admin.email);
      await page.goto('/workspace');

      await page.getByRole('button', { name: 'Delete workspace', exact: true }).click();
      const dialog = page.locator('dialog[open]');
      await expect(dialog).toContainText(`Delete ${team.name}?`);
      await expect(dialog).toContainText('cannot be undone');

      // Cancel keeps the workspace.
      await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
      await expect(dialog).toBeHidden();
      await expect(page.getByRole('heading', { level: 1, name: 'Manage workspace' })).toBeVisible();

      await page.getByRole('button', { name: 'Delete workspace', exact: true }).click();
      const confirmDialog = page.locator('dialog[open]');
      await confirmDialog
        .getByRole('button', { name: 'Delete workspace', exact: true })
        .click();
      await page.waitForURL('**/projects');

      const teams = await api('GET', '/api/teams', { cookie: admin.cookie });
      expect(teams.status).toBe(200);
      expect((teams.json as { teams: unknown[] }).teams).toEqual([]);
    } finally {
      await context.close();
    }
  });
});
