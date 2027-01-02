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
  uniqueEmail,
  uniqueName,
  waitForOutboxToken,
  withTeam,
  type ProjectRef,
  type SessionUser,
  type TaskRef,
  type TeamRef,
} from './helpers';

test.describe('Cross-team isolation (release requirement)', () => {
  const userIds: string[] = [];
  const teamIds: string[] = [];

  let admin: SessionUser;
  let member: SessionUser;
  let outsider: SessionUser;
  let teamA: TeamRef;
  let teamB: TeamRef;
  let project: ProjectRef;
  let task: TaskRef;
  let itemId: string;
  let commentId: string;

  test.beforeAll(async () => {
    admin = await registerUser('Isolation Admin');
    member = await registerUser('Isolation Member');
    outsider = await registerUser('Isolation Outsider');
    userIds.push(admin.id, member.id, outsider.id);

    teamA = await createTeam(admin.cookie, uniqueName('Alpha Team'));
    teamB = await createTeam(outsider.cookie, uniqueName('Beta Team'));
    teamIds.push(teamA.id, teamB.id);
    await addMembership(teamA.id, member.id, 'MEMBER');

    project = await createProject(admin.cookie, teamA.id, uniqueName('Alpha Secret Project'));
    task = await createTask(admin.cookie, teamA.id, project.id, uniqueName('Alpha Secret Task'));
    itemId = await createChecklistItem(admin.cookie, teamA.id, task.id, 'Secret item');
    commentId = await createComment(admin.cookie, teamA.id, task.id, 'Secret comment');
  });

  test.afterAll(async () => {
    await cleanupTestData(teamIds, userIds);
    await closeDb();
  });

  test('API: another team\'s user gets 404 across all team A resources', async () => {
    const outsiderSession = withTeam(outsider.cookie, teamB.id);
    const checks: Array<[string, string, unknown?]> = [
      ['GET', `/api/projects/${project.id}`],
      ['PATCH', `/api/projects/${project.id}`, { name: 'Taken over' }],
      ['POST', `/api/projects/${project.id}/archive`, {}],
      ['POST', `/api/projects/${project.id}/restore`, {}],
      ['GET', `/api/projects/${project.id}/tasks`],
      ['POST', `/api/projects/${project.id}/tasks`, { title: 'Intruder task' }],
      ['PATCH', `/api/tasks/${task.id}`, { title: 'Changed by intruder' }],
      ['DELETE', `/api/tasks/${task.id}`],
      ['POST', `/api/tasks/${task.id}/move`, { status: 'DONE', version: 1 }],
      ['GET', `/api/tasks/${task.id}/checklist`],
      ['POST', `/api/tasks/${task.id}/checklist`, { content: 'Intruder item' }],
      ['PATCH', `/api/tasks/${task.id}/checklist/${itemId}`, { isDone: true }],
      ['DELETE', `/api/tasks/${task.id}/checklist/${itemId}`],
      ['POST', `/api/tasks/${task.id}/checklist/reorder`, { ids: [itemId] }],
      ['GET', `/api/tasks/${task.id}/comments`],
      ['POST', `/api/tasks/${task.id}/comments`, { body: 'Intruder comment' }],
      ['DELETE', `/api/tasks/${task.id}/comments/${commentId}`],
    ];

    for (const [method, urlPath, body] of checks) {
      const res = await api(method, urlPath, { cookie: outsiderSession, body });
      expect(res.status, `${method} ${urlPath}`).toBe(404);
    }

    const list = await api('GET', '/api/projects', { cookie: outsiderSession });
    expect(list.status).toBe(200);
    expect(list.text).not.toContain(project.name);

    const board = await api('GET', `/api/projects/${project.id}/tasks`, { cookie: outsiderSession });
    expect(board.status).toBe(404);
    expect(board.text).not.toContain(task.title);
  });

  test('API: no session returns 401 and mutations without the correct Origin return 403 CSRF_REJECTED', async () => {
    const noSession: Array<[string, string, unknown?]> = [
      ['GET', `/api/projects/${project.id}`],
      ['GET', `/api/projects/${project.id}/tasks`],
      ['PATCH', `/api/tasks/${task.id}`, { title: 'No session' }],
      ['GET', `/api/tasks/${task.id}/checklist`],
      ['POST', `/api/tasks/${task.id}/checklist`, { content: 'No session' }],
      ['GET', `/api/tasks/${task.id}/comments`],
      ['POST', `/api/tasks/${task.id}/comments`, { body: 'No session' }],
      ['DELETE', `/api/tasks/${task.id}/comments/${commentId}`],
    ];
    for (const [method, urlPath, body] of noSession) {
      const res = await api(method, urlPath, { body });
      expect(res.status, `${method} ${urlPath}`).toBe(401);
    }

    const adminSession = withTeam(admin.cookie, teamA.id);
    const csrfCases: Array<[string, string, unknown, string | null]> = [
      ['POST', `/api/tasks/${task.id}/comments`, { body: 'CSRF comment' }, 'http://evil.example'],
      ['POST', `/api/tasks/${task.id}/comments`, { body: 'CSRF without origin' }, null],
      ['POST', `/api/tasks/${task.id}/checklist`, { content: 'CSRF checklist' }, 'http://evil.example'],
      ['DELETE', `/api/tasks/${task.id}/comments/${commentId}`, undefined, null],
    ];
    for (const [method, urlPath, body, origin] of csrfCases) {
      const res = await api(method, urlPath, { cookie: adminSession, body, origin });
      expect(res.status, `${method} ${urlPath} origin=${String(origin)}`).toBe(403);
      expect(errorCode(res), `${method} ${urlPath}`).toBe('CSRF_REJECTED');
    }

    const intact = await api('GET', `/api/tasks/${task.id}/comments`, { cookie: adminSession });
    expect(intact.status).toBe(200);
    expect(intact.text).toContain('Secret comment');
  });

  test('Archived project: MEMBER loses access, ADMIN is read-only, mutations return 409 PROJECT_ARCHIVED', async () => {
    const adminSession = withTeam(admin.cookie, teamA.id);
    const memberSession = withTeam(member.cookie, teamA.id);

    const memberRead = await api('GET', `/api/tasks/${task.id}/checklist`, { cookie: memberSession });
    const memberComments = await api('GET', `/api/tasks/${task.id}/comments`, { cookie: memberSession });
    expect(memberRead.status).toBe(200);
    expect(memberComments.status).toBe(200);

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

    for (const [method, urlPath] of [
      ['GET', `/api/projects/${project.id}`],
      ['GET', `/api/projects/${project.id}/tasks`],
      ['GET', `/api/tasks/${task.id}/checklist`],
      ['GET', `/api/tasks/${task.id}/comments`],
    ] as const) {
      const res = await api(method, urlPath, { cookie: memberSession });
      expect(res.status, `member ${method} ${urlPath}`).toBe(404);
    }

    const adminChecklist = await api('GET', `/api/tasks/${task.id}/checklist`, { cookie: adminSession });
    const adminComments = await api('GET', `/api/tasks/${task.id}/comments`, { cookie: adminSession });
    expect(adminChecklist.status).toBe(200);
    expect(adminComments.status).toBe(200);
    expect(adminComments.text).toContain('Secret comment');

    const mutations: Array<[string, string, unknown?]> = [
      ['PATCH', `/api/tasks/${task.id}`, { title: 'Edit archive' }],
      ['POST', `/api/tasks/${task.id}/move`, { status: 'DONE', version: 1 }],
      ['POST', `/api/tasks/${task.id}/checklist`, { content: 'Archive item' }],
      ['PATCH', `/api/tasks/${task.id}/checklist/${itemId}`, { isDone: true }],
      ['DELETE', `/api/tasks/${task.id}/checklist/${itemId}`],
      ['POST', `/api/tasks/${task.id}/checklist/reorder`, { ids: [itemId] }],
      ['POST', `/api/tasks/${task.id}/comments`, { body: 'Archive comment' }],
      ['DELETE', `/api/tasks/${task.id}/comments/${commentId}`],
    ];
    for (const [method, urlPath, body] of mutations) {
      const res = await api(method, urlPath, { cookie: adminSession, body });
      expect(res.status, `admin archive ${method} ${urlPath}`).toBe(409);
      expect(errorCode(res), `admin archive ${method} ${urlPath}`).toBe('PROJECT_ARCHIVED');
    }

    const restore = await api('POST', `/api/projects/${project.id}/restore`, {
      cookie: adminSession,
      body: {},
    });
    expect(restore.status).toBe(200);
  });

  test('API: isolation of team, invitation, and notification endpoints', async () => {
    const adminSession = withTeam(admin.cookie, teamA.id);
    const memberSession = withTeam(member.cookie, teamA.id);
    const outsiderSession = withTeam(outsider.cookie, teamB.id);

    const inviteeEmail = uniqueEmail('isolation-invite');
    const created = await api('POST', '/api/teams/invitations', {
      cookie: adminSession,
      body: { email: inviteeEmail, role: 'MEMBER' },
    });
    expect(created.status).toBe(201);
    const invitation = (created.json as { invitation: { id: string } }).invitation;

    // A team A member may not use admin-only endpoints.
    for (const [method, urlPath, body] of [
      ['GET', '/api/teams/invitations', undefined],
      ['POST', '/api/teams/invitations', { email: uniqueEmail('reject'), role: 'MEMBER' }],
      ['POST', `/api/teams/invitations/${invitation.id}/revoke`, {}],
      ['POST', `/api/teams/invitations/${invitation.id}/resend`, {}],
      ['PATCH', `/api/teams/members/${member.id}`, { role: 'ADMIN' }],
      ['DELETE', `/api/teams/members/${member.id}`, undefined],
    ] as Array<[string, string, unknown?]>) {
      const res = await api(method, urlPath, { cookie: memberSession, body });
      expect(res.status, `member ${method} ${urlPath}`).toBe(403);
      expect(errorCode(res), `member ${method} ${urlPath}`).toBe('FORBIDDEN');
    }

    // Another team's user does not see team A invitations and gets 404 for their resources.
    const outsiderList = await api('GET', '/api/teams/invitations', { cookie: outsiderSession });
    expect(outsiderList.status).toBe(200);
    expect(outsiderList.text).not.toContain(inviteeEmail);

    for (const [method, urlPath, body] of [
      ['POST', `/api/teams/invitations/${invitation.id}/revoke`, {}],
      ['POST', `/api/teams/invitations/${invitation.id}/resend`, {}],
      ['PATCH', `/api/teams/members/${member.id}`, { role: 'ADMIN' }],
      ['DELETE', `/api/teams/members/${member.id}`, undefined],
    ] as Array<[string, string, unknown?]>) {
      const res = await api(method, urlPath, { cookie: outsiderSession, body });
      expect(res.status, `outsider ${method} ${urlPath}`).toBe(404);
      expect(errorCode(res), `outsider ${method} ${urlPath}`).toMatch(
        /INVITATION_NOT_FOUND|MEMBER_NOT_FOUND/,
      );
    }

    const switchTeam = await api('POST', '/api/teams/active', {
      cookie: outsider.cookie,
      body: { teamId: teamA.id },
    });
    expect(switchTeam.status).toBe(404);
    expect(errorCode(switchTeam)).toBe('TEAM_NOT_FOUND');

    const token = await waitForOutboxToken(inviteeEmail, 'invitation');
    const acceptOutsider = await api('POST', '/api/invitations/accept', {
      cookie: outsider.cookie,
      body: { token },
    });
    expect(acceptOutsider.status).toBe(403);
    expect(errorCode(acceptOutsider)).toBe('EMAIL_MISMATCH');

    const noSession = await api('GET', '/api/notifications');
    expect(noSession.status).toBe(401);
    expect(errorCode(noSession)).toBe('UNAUTHENTICATED');
    const notifications = await api('GET', '/api/notifications', { cookie: outsider.cookie });
    expect(notifications.status).toBe(200);
    expect((notifications.json as { items?: unknown[] }).items).toEqual([]);

    const csrfInvite = await api('POST', '/api/teams/invitations', {
      cookie: adminSession,
      body: { email: uniqueEmail('csrf'), role: 'MEMBER' },
      origin: null,
    });
    expect(csrfInvite.status).toBe(403);
    expect(errorCode(csrfInvite)).toBe('CSRF_REJECTED');
    const csrfMember = await api('PATCH', `/api/teams/members/${member.id}`, {
      cookie: adminSession,
      body: { role: 'ADMIN' },
      origin: 'http://evil.example',
    });
    expect(csrfMember.status).toBe(403);
    expect(errorCode(csrfMember)).toBe('CSRF_REJECTED');
  });

  test('UI: another team\'s user cannot open team A project/task page', async ({ browser }) => {
    const outsiderContext = await browser.newContext();
    const outsiderPage = await outsiderContext.newPage();
    await loginViaUi(outsiderPage, outsider.email);

    const projectRes = await outsiderPage.goto(`/projects/${project.id}`);
    expect(projectRes?.status()).toBe(404);
    expect(await outsiderPage.locator('body').innerText()).not.toContain(project.name);

    const taskRes = await outsiderPage.goto(`/projects/${project.id}/tasks/${task.id}`);
    expect(taskRes?.status()).toBe(404);
    expect(await outsiderPage.locator('body').innerText()).not.toContain(task.title);

    await outsiderPage.goto('/projects');
    expect(await outsiderPage.locator('body').innerText()).not.toContain(project.name);
    await outsiderContext.close();

    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    await loginViaUi(adminPage, admin.email);
    await adminPage.goto('/projects');
    await expect(adminPage.getByRole('link', { name: project.name })).toBeVisible();
    await adminPage.getByRole('link', { name: project.name }).click();
    await adminPage.waitForURL(`**/projects/${project.id}`);
    await expect(adminPage.locator('h1')).toHaveText(project.name);
    await adminContext.close();
  });
});
