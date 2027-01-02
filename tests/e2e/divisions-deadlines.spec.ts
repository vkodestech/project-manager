import { expect, test } from '@playwright/test';
import {
  addMembership,
  api,
  cleanupTestData,
  closeDb,
  createProject,
  createTeam,
  errorCode,
  loginViaUi,
  registerUser,
  uniqueEmail,
  uniqueName,
  waitForOutboxToken,
  withTeam,
  type SessionUser,
  type TeamRef,
} from './helpers';

interface DivisionJson {
  readonly id: string;
  readonly teamId: string;
  readonly name: string;
  readonly description: string | null;
  readonly memberCount: number;
  readonly projectCount: number;
}

interface TaskJson {
  readonly id: string;
  readonly status: string;
  readonly dueDate: string | null;
  readonly deadline: string | null;
  readonly completedAt: string | null;
  readonly version: number;
  readonly delay: {
    readonly level: string;
    readonly daysLateDue: number;
    readonly daysLateDeadline: number;
  };
}

test.describe('Divisions & task deadlines (F8, F9)', () => {
  const userIds: string[] = [];
  const teamIds: string[] = [];
  let admin: SessionUser;
  let member: SessionUser;
  let outsider: SessionUser;
  let teamA: TeamRef;
  let teamB: TeamRef;

  test.beforeAll(async () => {
    admin = await registerUser('Division Admin');
    member = await registerUser('Division Member');
    outsider = await registerUser('Division Outsider');
    userIds.push(admin.id, member.id, outsider.id);
    teamA = await createTeam(admin.cookie, uniqueName('Division Team A'));
    teamB = await createTeam(outsider.cookie, uniqueName('Division Team B'));
    teamIds.push(teamA.id, teamB.id);
    await addMembership(teamA.id, member.id, 'MEMBER');
  });

  test.afterAll(async () => {
    await cleanupTestData(teamIds, userIds);
    await closeDb();
  });

  test('API: division CRUD, case-insensitive uniqueness, permissions, and isolation', async () => {
    const adminSession = withTeam(admin.cookie, teamA.id);
    const memberSession = withTeam(member.cookie, teamA.id);
    const outsiderSession = withTeam(outsider.cookie, teamB.id);

    const created = await api('POST', '/api/divisions', {
      cookie: adminSession,
      body: { name: '  Web   Team  ', description: '  Core web  ' },
    });
    expect(created.status).toBe(201);
    const division = (created.json as { division: DivisionJson }).division;
    expect(division.name).toBe('Web Team');
    expect(division.description).toBe('Core web');
    expect(division.memberCount).toBe(0);
    expect(division.projectCount).toBe(0);

    const duplicate = await api('POST', '/api/divisions', {
      cookie: adminSession,
      body: { name: 'web team' },
    });
    expect(duplicate.status).toBe(409);
    expect(errorCode(duplicate)).toBe('DIVISION_NAME_TAKEN');

    // The same name is allowed in another team.
    const otherTeam = await api('POST', '/api/divisions', {
      cookie: outsiderSession,
      body: { name: 'WEB TEAM' },
    });
    expect(otherTeam.status).toBe(201);

    // Members can view divisions but cannot manage them.
    const memberList = await api('GET', '/api/divisions', { cookie: memberSession });
    expect(memberList.status).toBe(200);
    expect(
      (memberList.json as { divisions: DivisionJson[] }).divisions.some(
        (item) => item.id === division.id,
      ),
    ).toBe(true);
    for (const [method, path, body] of [
      ['POST', '/api/divisions', { name: 'Blocked' }],
      ['PATCH', `/api/divisions/${division.id}`, { name: 'Blocked' }],
      ['DELETE', `/api/divisions/${division.id}`, undefined],
    ] as const) {
      const res = await api(method, path, { cookie: memberSession, body });
      expect(res.status, `${method} ${path}`).toBe(403);
      expect(errorCode(res), `${method} ${path}`).toBe('FORBIDDEN');
    }

    // Another team cannot see or mutate team A's division.
    const outsiderList = await api('GET', '/api/divisions', { cookie: outsiderSession });
    expect(outsiderList.status).toBe(200);
    expect(
      (outsiderList.json as { divisions: DivisionJson[] }).divisions.some(
        (item) => item.id === division.id,
      ),
    ).toBe(false);
    for (const [method, path, body] of [
      ['PATCH', `/api/divisions/${division.id}`, { name: 'Hijacked' }],
      ['DELETE', `/api/divisions/${division.id}`, undefined],
    ] as const) {
      const res = await api(method, path, { cookie: outsiderSession, body });
      expect(res.status, `${method} ${path}`).toBe(404);
      expect(errorCode(res), `${method} ${path}`).toBe('NOT_FOUND');
    }

    // Validation and update.
    const blank = await api('POST', '/api/divisions', { cookie: adminSession, body: { name: ' ' } });
    expect(blank.status).toBe(422);
    expect(errorCode(blank)).toBe('VALIDATION_ERROR');
    const updated = await api('PATCH', `/api/divisions/${division.id}`, {
      cookie: adminSession,
      body: { name: 'Web Platform', description: 'Platform team' },
    });
    expect(updated.status).toBe(200);
    expect((updated.json as { division: DivisionJson }).division.name).toBe('Web Platform');
    const emptyUpdate = await api('PATCH', `/api/divisions/${division.id}`, {
      cookie: adminSession,
      body: {},
    });
    expect(emptyUpdate.status).toBe(422);
  });

  test('API: division assignment on member, invitation, and project; filter; delete unassigns', async () => {
    const adminSession = withTeam(admin.cookie, teamA.id);
    const memberSession = withTeam(member.cookie, teamA.id);
    const outsiderSession = withTeam(outsider.cookie, teamB.id);

    const createdDivision = await api('POST', '/api/divisions', {
      cookie: adminSession,
      body: { name: uniqueName('Design') },
    });
    expect(createdDivision.status).toBe(201);
    const division = (createdDivision.json as { division: DivisionJson }).division;

    const otherDivisionRes = await api('POST', '/api/divisions', {
      cookie: outsiderSession,
      body: { name: uniqueName('Other') },
    });
    const otherDivision = (otherDivisionRes.json as { division: DivisionJson }).division;

    // Assign member; reject invalid/cross-team division and non-admin changes.
    const assigned = await api('PATCH', `/api/teams/members/${member.id}`, {
      cookie: adminSession,
      body: { divisionId: division.id },
    });
    expect(assigned.status).toBe(200);
    expect((assigned.json as { member: { divisionId: string | null } }).member.divisionId).toBe(
      division.id,
    );
    const crossTeam = await api('PATCH', `/api/teams/members/${member.id}`, {
      cookie: adminSession,
      body: { divisionId: otherDivision.id },
    });
    expect(crossTeam.status).toBe(422);
    expect(errorCode(crossTeam)).toBe('VALIDATION_ERROR');
    const memberForbidden = await api('PATCH', `/api/teams/members/${member.id}`, {
      cookie: memberSession,
      body: { divisionId: division.id },
    });
    expect(memberForbidden.status).toBe(403);

    // Invitation carries the division through preview and acceptance.
    const inviteeEmail = uniqueEmail('division-invite');
    const invited = await api('POST', '/api/teams/invitations', {
      cookie: adminSession,
      body: { email: inviteeEmail, role: 'MEMBER', divisionId: division.id },
    });
    expect(invited.status).toBe(201);
    const invitation = (
      invited.json as { invitation: { divisionId: string | null; division: { id: string } | null } }
    ).invitation;
    expect(invitation.divisionId).toBe(division.id);
    expect(invitation.division?.id).toBe(division.id);

    const badInvite = await api('POST', '/api/teams/invitations', {
      cookie: adminSession,
      body: { email: uniqueEmail('bad-div'), role: 'MEMBER', divisionId: otherDivision.id },
    });
    expect(badInvite.status).toBe(422);

    const token = await waitForOutboxToken(inviteeEmail, 'invitation');
    const invitee = await registerUser('Division Invitee', inviteeEmail);
    userIds.push(invitee.id);
    const preview = await api('POST', '/api/invitations/lookup', {
      cookie: invitee.cookie,
      body: { token },
    });
    expect(preview.status).toBe(200);
    expect(
      (preview.json as { invitation: { divisionName: string | null } }).invitation.divisionName,
    ).toBe(division.name);
    const accepted = await api('POST', '/api/invitations/accept', {
      cookie: invitee.cookie,
      body: { token },
    });
    expect(accepted.status).toBe(200);

    const afterInvite = await api('GET', '/api/divisions', { cookie: adminSession });
    const counts = (afterInvite.json as { divisions: DivisionJson[] }).divisions.find(
      (item) => item.id === division.id,
    );
    expect(counts?.memberCount).toBe(2);

    // Projects accept, validate, filter, and clear divisions.
    const projectName = uniqueName('Division Project');
    const projectRes = await api('POST', '/api/projects', {
      cookie: adminSession,
      body: { name: projectName, divisionId: division.id },
    });
    expect(projectRes.status).toBe(201);
    const project = (projectRes.json as { project: { id: string; division: { id: string } | null } })
      .project;
    expect(project.division?.id).toBe(division.id);

    const crossProject = await api('POST', '/api/projects', {
      cookie: adminSession,
      body: { name: uniqueName('Bad Division Project'), divisionId: otherDivision.id },
    });
    expect(crossProject.status).toBe(422);

    const plainProject = await createProject(admin.cookie, teamA.id, uniqueName('Plain Project'));

    const filtered = await api('GET', `/api/projects?divisionId=${division.id}`, {
      cookie: memberSession,
    });
    expect(filtered.status).toBe(200);
    const filteredProjects = (filtered.json as { projects: Array<{ id: string }> }).projects;
    expect(filteredProjects.some((item) => item.id === project.id)).toBe(true);
    expect(filteredProjects.some((item) => item.id === plainProject.id)).toBe(false);

    // Clearing on update.
    const updatedProject = await api('PATCH', `/api/projects/${project.id}`, {
      cookie: adminSession,
      body: { divisionId: null },
    });
    expect(updatedProject.status).toBe(200);
    expect(
      (updatedProject.json as { project: { division: { id: string } | null } }).project.division,
    ).toBeNull();

    // Reassign then delete the division: member, invitation, and project become unassigned.
    const reassigned = await api('PATCH', `/api/projects/${project.id}`, {
      cookie: adminSession,
      body: { divisionId: division.id },
    });
    expect(reassigned.status).toBe(200);
    const beforeDelete = await api('GET', `/api/projects?divisionId=${division.id}`, {
      cookie: adminSession,
    });
    expect((beforeDelete.json as { projects: Array<{ id: string }> }).projects.length).toBeGreaterThan(0);

    const removed = await api('DELETE', `/api/divisions/${division.id}`, { cookie: adminSession });
    expect(removed.status).toBe(200);
    expect((removed.json as { ok: boolean }).ok).toBe(true);

    const afterDeleteList = await api('GET', '/api/divisions', { cookie: adminSession });
    expect(
      (afterDeleteList.json as { divisions: DivisionJson[] }).divisions.some(
        (item) => item.id === division.id,
      ),
    ).toBe(false);
    const projectAfter = await api('GET', `/api/projects/${project.id}`, {
      cookie: adminSession,
    });
    expect(projectAfter.status).toBe(200);
    expect(
      (projectAfter.json as { project: { division: { id: string } | null } }).project.division,
    ).toBeNull();

    const afterDeleteDivisions = await api('GET', '/api/divisions', { cookie: adminSession });
    expect(afterDeleteDivisions.status).toBe(200);
    const memberCounts = (afterDeleteDivisions.json as { divisions: DivisionJson[] }).divisions;
    expect(memberCounts.some((item) => item.id === division.id)).toBe(false);
  });

  test('API: deadlines, delay derivation, completedAt lifecycle, and schedule validation', async () => {
    const adminSession = withTeam(admin.cookie, teamA.id);
    const project = await createProject(admin.cookie, teamA.id, uniqueName('Deadline Project'));
    const url = `/api/projects/${project.id}/tasks`;

    const create = async (body: Record<string, unknown>) =>
      api('POST', url, { cookie: adminSession, body: { title: uniqueName('Deadline Task'), ...body } });

    // Invalid deadline and deadline before due date.
    const badFormat = await create({ deadline: '2027-02-30' });
    expect(badFormat.status).toBe(422);
    expect(
      (badFormat.json as { error?: { fields?: Record<string, string> } }).error?.fields?.deadline,
    ).toContain('YYYY-MM-DD');
    const beforeDue = await create({ dueDate: '2027-01-10', deadline: '2027-01-09' });
    expect(beforeDue.status).toBe(422);
    expect(
      (beforeDue.json as { error?: { fields?: Record<string, string> } }).error?.fields?.deadline,
    ).toBe('Deadline must be on or after the due date.');

    // Open task between due date and deadline => DUE_PASSED.
    const duePassedRes = await create({ dueDate: '2020-01-01', deadline: '2099-12-31' });
    expect(duePassedRes.status).toBe(201);
    const duePassed = (duePassedRes.json as { task: TaskJson }).task;
    expect(duePassed.deadline).toBe('2099-12-31');
    expect(duePassed.completedAt).toBeNull();
    expect(duePassed.delay.level).toBe('DUE_PASSED');
    expect(duePassed.delay.daysLateDue).toBeGreaterThan(0);
    expect(duePassed.delay.daysLateDeadline).toBe(0);

    // Open task past deadline => DELAYED.
    const delayedRes = await create({ dueDate: '2020-01-01', deadline: '2020-01-10' });
    expect(delayedRes.status).toBe(201);
    const delayed = (delayedRes.json as { task: TaskJson }).task;
    expect(delayed.delay.level).toBe('DELAYED');
    expect(delayed.delay.daysLateDeadline).toBeGreaterThan(0);

    // Open task past due with no deadline => DELAYED (backwards compatible).
    const dueOnlyRes = await create({ dueDate: '2020-01-01' });
    const dueOnly = (dueOnlyRes.json as { task: TaskJson }).task;
    expect(dueOnly.delay.level).toBe('DELAYED');
    expect(dueOnly.delay.daysLateDeadline).toBe(0);

    // DONE task created directly gets completedAt and DONE_LATE.
    const createdDoneRes = await create({
      status: 'DONE',
      dueDate: '2020-01-01',
      deadline: '2020-01-10',
    });
    expect(createdDoneRes.status).toBe(201);
    const createdDone = (createdDoneRes.json as { task: TaskJson }).task;
    expect(createdDone.completedAt).not.toBeNull();
    expect(createdDone.delay.level).toBe('DONE_LATE');

    // PATCH validates merged schedule: moving due after existing deadline fails.
    const scheduled = await create({ dueDate: '2026-12-31', deadline: '2027-01-05' });
    const scheduledTask = (scheduled.json as { task: TaskJson }).task;
    const mergedInvalid = await api('PATCH', `/api/tasks/${scheduledTask.id}`, {
      cookie: adminSession,
      body: { dueDate: '2027-01-10' },
    });
    expect(mergedInvalid.status).toBe(422);
    expect(
      (mergedInvalid.json as { error?: { fields?: Record<string, string> } }).error?.fields
        ?.deadline,
    ).toBe('Deadline must be on or after the due date.');
    const mergedValid = await api('PATCH', `/api/tasks/${scheduledTask.id}`, {
      cookie: adminSession,
      body: { dueDate: '2027-01-05', deadline: '2027-01-05' },
    });
    expect(mergedValid.status).toBe(200);
    expect((mergedValid.json as { task: TaskJson }).task.deadline).toBe('2027-01-05');
    const cleared = await api('PATCH', `/api/tasks/${scheduledTask.id}`, {
      cookie: adminSession,
      body: { deadline: null },
    });
    expect(cleared.status).toBe(200);
    expect((cleared.json as { task: TaskJson }).task.deadline).toBeNull();

    // Moving a task into DONE sets completedAt; moving out clears it.
    const moveIn = await api('POST', `/api/tasks/${delayed.id}/move`, {
      cookie: adminSession,
      body: { status: 'DONE', position: 0, version: delayed.version },
    });
    expect(moveIn.status).toBe(200);
    const done = (moveIn.json as { task: TaskJson }).task;
    expect(done.completedAt).not.toBeNull();
    expect(done.delay.level).toBe('DONE_LATE');
    const moveOut = await api('POST', `/api/tasks/${delayed.id}/move`, {
      cookie: adminSession,
      body: { status: 'TODO', position: 0, version: done.version },
    });
    expect(moveOut.status).toBe(200);
    const reopened = (moveOut.json as { task: TaskJson }).task;
    expect(reopened.completedAt).toBeNull();
    expect(reopened.delay.level).toBe('DELAYED');

    // A future-due task completed now is DONE_ON_TIME.
    const futureRes = await create({ dueDate: '2099-01-01', deadline: '2099-01-10' });
    const future = (futureRes.json as { task: TaskJson }).task;
    const onTimeRes = await api('POST', `/api/tasks/${future.id}/move`, {
      cookie: adminSession,
      body: { status: 'DONE', position: 0, version: future.version },
    });
    expect(onTimeRes.status).toBe(200);
    const onTime = (onTimeRes.json as { task: TaskJson }).task;
    expect(onTime.delay.level).toBe('DONE_ON_TIME');
    expect(onTime.completedAt).not.toBeNull();
  });

  test('UI: divisions management page and board deadline badge/form', async ({ page }) => {
    // Divisions page: admin creates a division via dialog and sees it listed.
    await loginViaUi(page, admin.email);
    await page.goto('/divisions');
    await expect(page.getByRole('heading', { name: 'Divisions', level: 1 })).toBeVisible();
    await page.getByRole('button', { name: 'New division' }).click();
    const divisionName = uniqueName('UI Division');
    await page.getByLabel('Division name').fill(divisionName);
    await page.getByRole('button', { name: 'Create division' }).click();
    await expect(page.getByRole('listitem').filter({ hasText: divisionName })).toBeVisible();

    // Projects page exposes division filter.
    await page.goto('/projects');
    await expect(page.locator('form.project-filter-form')).toContainText('Division');

    // Board: create a task with a deadline through the form and see the derived badge.
    const projectName = uniqueName('UI Deadline Project');
    const project = await createProject(admin.cookie, teamA.id, projectName);
    await page.goto(`/board?project=${project.id}`);
    await page.getByRole('button', { name: 'Add task' }).first().click();
    const taskTitle = uniqueName('UI Deadline Task');
    await page.getByLabel('Task title').fill(taskTitle);
    await page.getByLabel(/^Due date/i).fill('2020-01-01');
    await page.getByLabel(/^Deadline/i).fill('2020-01-10');
    const taskDialog = page.getByRole('dialog');
    await taskDialog.getByRole('button', { name: 'Add task', exact: true }).click();
    await expect(page.getByRole('link', { name: taskTitle })).toBeVisible();
    await expect(page.getByText(/Delayed ·/).first()).toBeVisible();
    await page.getByRole('link', { name: taskTitle }).click();
    await expect(page.getByText(/Delayed ·/).first()).toBeVisible();
    await expect(page.getByText(/past deadline/).first()).toBeVisible();
  });
});
