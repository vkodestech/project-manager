import { expect, test } from '@playwright/test';
import {
  addMembership,
  api,
  cleanupTestData,
  closeDb,
  createTeam,
  errorCode,
  expectAxeClean,
  expireInvitationsByEmail,
  loginUser,
  loginViaUi,
  registerUser,
  uniqueEmail,
  uniqueName,
  waitForOutboxToken,
  withTeam,
  type SessionUser,
  type TeamRef,
} from './helpers';

async function invite(
  adminCookie: string,
  teamId: string,
  email: string,
  role: 'ADMIN' | 'MEMBER' = 'MEMBER',
): Promise<{ id: string; email: string }> {
  const res = await api('POST', '/api/teams/invitations', {
    cookie: withTeam(adminCookie, teamId),
    body: { email, role },
  });
  if (res.status !== 201) {
    throw new Error(`invite failed: ${res.status} ${res.text.slice(0, 200)}`);
  }
  const invitation = (res.json as { invitation: { id: string; email: string } }).invitation;
  return invitation;
}

test.describe('Team members & invitations (F4) + team endpoint isolation', () => {
  const userIds: string[] = [];
  const teamIds: string[] = [];

  let admin: SessionUser;
  let member: SessionUser;
  let outsider: SessionUser;
  let teamA: TeamRef;
  let teamB: TeamRef;

  test.beforeAll(async () => {
    admin = await registerUser('Team A Admin');
    member = await registerUser('Team A Member');
    outsider = await registerUser('Team B Admin');
    userIds.push(admin.id, member.id, outsider.id);
    teamA = await createTeam(admin.cookie, uniqueName('Alpha Members Team'));
    teamB = await createTeam(outsider.cookie, uniqueName('Beta Members Team'));
    teamIds.push(teamA.id, teamB.id);
    await addMembership(teamA.id, member.id, 'MEMBER');
  });

  test.afterAll(async () => {
    await cleanupTestData(teamIds, userIds);
    await closeDb();
  });

  test('API: isolation of team, invitation, notification endpoints and CSRF', async () => {
    const adminSession = withTeam(admin.cookie, teamA.id);
    const memberSession = withTeam(member.cookie, teamA.id);
    const outsiderSession = withTeam(outsider.cookie, teamB.id);

    const inviteeEmail = uniqueEmail('isolation-invite');
    const invitation = await invite(admin.cookie, teamA.id, inviteeEmail);

    // Team A members may not use admin-only endpoints.
    const memberChecks: Array<[string, string, unknown?]> = [
      ['GET', '/api/teams/invitations'],
      ['POST', '/api/teams/invitations', { email: uniqueEmail('reject'), role: 'MEMBER' }],
      ['POST', `/api/teams/invitations/${invitation.id}/revoke`, {}],
      ['POST', `/api/teams/invitations/${invitation.id}/resend`, {}],
      ['PATCH', `/api/teams/members/${member.id}`, { role: 'ADMIN' }],
      ['DELETE', `/api/teams/members/${member.id}`],
    ];
    for (const [method, urlPath, body] of memberChecks) {
      const res = await api(method, urlPath, { cookie: memberSession, body });
      expect(res.status, `member ${method} ${urlPath}`).toBe(403);
      expect(errorCode(res), `member ${method} ${urlPath}`).toBe('FORBIDDEN');
    }

    // Another team's user does not see team A invitations and cannot touch their resources.
    const outsiderList = await api('GET', '/api/teams/invitations', { cookie: outsiderSession });
    expect(outsiderList.status).toBe(200);
    expect(outsiderList.text).not.toContain(inviteeEmail);

    const outsiderChecks: Array<[string, string, unknown?]> = [
      ['POST', `/api/teams/invitations/${invitation.id}/revoke`, {}],
      ['POST', `/api/teams/invitations/${invitation.id}/resend`, {}],
      ['PATCH', `/api/teams/members/${member.id}`, { role: 'ADMIN' }],
      ['DELETE', `/api/teams/members/${member.id}`],
    ];
    for (const [method, urlPath, body] of outsiderChecks) {
      const res = await api(method, urlPath, { cookie: outsiderSession, body });
      expect(res.status, `outsider ${method} ${urlPath}`).toBe(404);
      expect(errorCode(res), `outsider ${method} ${urlPath}`).toMatch(
        /INVITATION_NOT_FOUND|MEMBER_NOT_FOUND/,
      );
    }

    // Cannot select a team the user does not belong to.
    const switchTeam = await api('POST', '/api/teams/active', {
      cookie: outsider.cookie,
      body: { teamId: teamA.id },
    });
    expect(switchTeam.status).toBe(404);
    expect(errorCode(switchTeam)).toBe('TEAM_NOT_FOUND');

    // A team A invitation cannot be accepted by an account with a different email.
    const token = await waitForOutboxToken(inviteeEmail, 'invitation');
    const acceptOutsider = await api('POST', '/api/invitations/accept', {
      cookie: outsider.cookie,
      body: { token },
    });
    expect(acceptOutsider.status).toBe(403);
    expect(errorCode(acceptOutsider)).toBe('EMAIL_MISMATCH');

    // Notifications require a session.
    const noSession = await api('GET', '/api/notifications');
    expect(noSession.status).toBe(401);
    expect(errorCode(noSession)).toBe('UNAUTHENTICATED');
    const notifications = await api('GET', '/api/notifications', { cookie: outsider.cookie });
    expect(notifications.status).toBe(200);
    expect((notifications.json as { items?: unknown[] }).items).toEqual([]);

    // Team mutations without Origin are rejected by CSRF protection.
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

  test('API: direct add member — admin only, validation, unique email, and sign in', async () => {
    const adminH = await registerUser('Direct Add Admin');
    const existingH = await registerUser('Already Registered');
    userIds.push(adminH.id, existingH.id);
    const teamH = await createTeam(adminH.cookie, uniqueName('Direct Add Team'));
    teamIds.push(teamH.id);
    const adminSession = withTeam(adminH.cookie, teamH.id);

    const newEmail = uniqueEmail('direct-add');
    const newName = uniqueName('Direct Member');
    const newPassword = 'NewPassword12345!';
    const validBody = {
      name: newName,
      email: newEmail.toUpperCase(),
      password: newPassword,
      role: 'MEMBER',
    };

    // Only admins may add members.
    const memberAttempt = await api('POST', '/api/teams/members', {
      cookie: withTeam(member.cookie, teamA.id),
      body: validBody,
    });
    expect(memberAttempt.status).toBe(403);
    expect(errorCode(memberAttempt)).toBe('FORBIDDEN');

    // Mutations without Origin are rejected by CSRF protection.
    const csrfAttempt = await api('POST', '/api/teams/members', {
      cookie: adminSession,
      body: validBody,
      origin: null,
    });
    expect(csrfAttempt.status).toBe(403);
    expect(errorCode(csrfAttempt)).toBe('CSRF_REJECTED');

    // Field validation returns 422 with per-field details.
    const invalid = await api('POST', '/api/teams/members', {
      cookie: adminSession,
      body: { name: '', email: 'not-an-email', password: 'short', role: 'OWNER' },
    });
    expect(invalid.status).toBe(422);
    expect(errorCode(invalid)).toBe('VALIDATION_ERROR');
    const invalidFields = (invalid.json as { error?: { fields?: Record<string, string> } }).error
      ?.fields;
    expect(Object.keys(invalidFields ?? {}).sort()).toEqual(['email', 'name', 'password', 'role']);

    // Success: the new account is created and immediately becomes a team member.
    const created = await api('POST', '/api/teams/members', {
      cookie: adminSession,
      body: validBody,
    });
    expect(created.status).toBe(201);
    const memberBody = (
      created.json as {
        member: { userId: string; name: string; email: string; role: string };
      }
    ).member;
    userIds.push(memberBody.userId);
    expect(memberBody.name).toBe(newName);
    expect(memberBody.email).toBe(newEmail);
    expect(memberBody.role).toBe('MEMBER');
    expect(created.text).not.toContain(newPassword);
    expect(created.text).not.toContain('passwordHash');

    // The password set by the admin works for sign-in and the team is immediately active.
    const addedSession = await loginUser(newEmail, newPassword);
    expect(addedSession.id).toBe(memberBody.userId);
    const teams = await api('GET', '/api/teams', { cookie: addedSession.cookie });
    expect(teams.status).toBe(200);
    expect(teams.text).toContain(teamH.name);

    // An email that is already a member of this team is rejected with ALREADY_MEMBER.
    const alreadyMember = await api('POST', '/api/teams/members', {
      cookie: adminSession,
      body: { ...validBody, email: adminH.email },
    });
    expect(alreadyMember.status).toBe(409);
    expect(errorCode(alreadyMember)).toBe('ALREADY_MEMBER');

    // A registered email that is not a team member is rejected with EMAIL_TAKEN.
    const taken = await api('POST', '/api/teams/members', {
      cookie: adminSession,
      body: { ...validBody, email: existingH.email },
    });
    expect(taken.status).toBe(409);
    expect(errorCode(taken)).toBe('EMAIL_TAKEN');
    expect(taken.text).toContain('invitation');
  });

  test('API: invitation lifecycle — email normalization, resend, revoke, expire, single use', async () => {
    const adminE = await registerUser('Team E Admin');
    const invitee1 = await registerUser('Invitee One');
    const invitee2 = await registerUser('Invitee Two');
    const invitee3 = await registerUser('Invitee Three');
    userIds.push(adminE.id, invitee1.id, invitee2.id, invitee3.id);
    const teamE = await createTeam(adminE.cookie, uniqueName('Invitation Team'));
    teamIds.push(teamE.id);
    const adminSession = withTeam(adminE.cookie, teamE.id);

    // Email normalization + sends an email.
    const created = await api('POST', '/api/teams/invitations', {
      cookie: adminSession,
      body: { email: `  ${invitee1.email.toUpperCase()}  `, role: 'MEMBER' },
    });
    expect(created.status).toBe(201);
    const createdBody = created.json as {
      invitation: { id: string; email: string; role: string; status: string };
      emailSent: boolean;
    };
    expect(createdBody.invitation.email).toBe(invitee1.email);
    expect(createdBody.invitation.status).toBe('PENDING');
    expect(createdBody.emailSent).toBe(true);
    expect(created.text).not.toContain('tokenHash');

    const token1 = await waitForOutboxToken(invitee1.email, 'invitation');

    const preview = await api('POST', '/api/invitations/lookup', {
      cookie: invitee1.cookie,
      body: { token: token1 },
    });
    expect(preview.status).toBe(200);
    const previewInv = (
      preview.json as {
        invitation: { teamName: string; role: string; status: string; emailMatch: boolean };
      }
    ).invitation;
    expect(previewInv.teamName).toBe(teamE.name);
    expect(previewInv.role).toBe('MEMBER');
    expect(previewInv.status).toBe('PENDING');
    expect(previewInv.emailMatch).toBe(true);

    const previewOther = await api('POST', '/api/invitations/lookup', {
      cookie: invitee2.cookie,
      body: { token: token1 },
    });
    expect(previewOther.status).toBe(200);
    expect((previewOther.json as { invitation: { emailMatch: boolean } }).invitation.emailMatch).toBe(
      false,
    );

    // A duplicate invitation for the same email is rejected.
    const duplicate = await api('POST', '/api/teams/invitations', {
      cookie: adminSession,
      body: { email: invitee1.email, role: 'MEMBER' },
    });
    expect(duplicate.status).toBe(409);
    expect(errorCode(duplicate)).toBe('INVITATION_EXISTS');

    // Resend: the old token becomes invalid.
    const resend = await api('POST', `/api/teams/invitations/${createdBody.invitation.id}/resend`, {
      cookie: adminSession,
      body: {},
    });
    expect(resend.status).toBe(200);
    const resent = (
      resend.json as { invitation: { id: string; email: string }; emailSent: boolean }
    );
    expect(resent.emailSent).toBe(true);
    expect(resent.invitation.id).not.toBe(createdBody.invitation.id);
    const token2 = await waitForOutboxToken(invitee1.email, 'invitation', token1);
    expect(token2).not.toBe(token1);

    const oldToken = await api('POST', '/api/invitations/accept', {
      cookie: invitee1.cookie,
      body: { token: token1 },
    });
    expect(oldToken.status).toBe(409);
    expect(errorCode(oldToken)).toBe('INVITATION_REVOKED');

    // Accepting with the wrong email is rejected.
    const wrongEmail = await api('POST', '/api/invitations/accept', {
      cookie: invitee2.cookie,
      body: { token: token2 },
    });
    expect(wrongEmail.status).toBe(403);
    expect(errorCode(wrongEmail)).toBe('EMAIL_MISMATCH');

    // Accepting with the correct email: immediately becomes a member.
    const accepted = await api('POST', '/api/invitations/accept', {
      cookie: invitee1.cookie,
      body: { token: token2 },
    });
    expect(accepted.status).toBe(200);
    const acceptedBody = accepted.json as {
      ok: boolean;
      team: { id: string; name: string };
      role: string;
      alreadyMember: boolean;
    };
    expect(acceptedBody.team.id).toBe(teamE.id);
    expect(acceptedBody.role).toBe('MEMBER');
    expect(acceptedBody.alreadyMember).toBe(false);

    const access = await api('GET', '/api/projects', {
      cookie: withTeam(invitee1.cookie, teamE.id),
    });
    expect(access.status).toBe(200);

    const reuse = await api('POST', '/api/invitations/accept', {
      cookie: invitee1.cookie,
      body: { token: token2 },
    });
    expect(reuse.status).toBe(409);
    expect(errorCode(reuse)).toBe('INVITATION_USED');

    const revokeAccepted = await api(
      'POST',
      `/api/teams/invitations/${resent.invitation.id}/revoke`,
      { cookie: adminSession, body: {} },
    );
    expect(revokeAccepted.status).toBe(409);
    expect(errorCode(revokeAccepted)).toBe('INVITATION_ACCEPTED');

    const resendAccepted = await api(
      'POST',
      `/api/teams/invitations/${resent.invitation.id}/resend`,
      { cookie: adminSession, body: {} },
    );
    expect(resendAccepted.status).toBe(409);
    expect(errorCode(resendAccepted)).toBe('INVITATION_ACCEPTED');

    const inviteMember = await api('POST', '/api/teams/invitations', {
      cookie: adminSession,
      body: { email: invitee1.email, role: 'MEMBER' },
    });
    expect(inviteMember.status).toBe(409);
    expect(errorCode(inviteMember)).toBe('ALREADY_MEMBER');

    // Cancel an invitation.
    const inv2 = await invite(adminE.cookie, teamE.id, invitee2.email);
    const token3 = await waitForOutboxToken(invitee2.email, 'invitation');
    const revoke = await api('POST', `/api/teams/invitations/${inv2.id}/revoke`, {
      cookie: adminSession,
      body: {},
    });
    expect(revoke.status).toBe(200);
    const revokeAgain = await api('POST', `/api/teams/invitations/${inv2.id}/revoke`, {
      cookie: adminSession,
      body: {},
    });
    expect(revokeAgain.status).toBe(200);

    const acceptRevoked = await api('POST', '/api/invitations/accept', {
      cookie: invitee2.cookie,
      body: { token: token3 },
    });
    expect(acceptRevoked.status).toBe(409);
    expect(errorCode(acceptRevoked)).toBe('INVITATION_REVOKED');

    const resendRevoked = await api('POST', `/api/teams/invitations/${inv2.id}/resend`, {
      cookie: adminSession,
      body: {},
    });
    expect(resendRevoked.status).toBe(409);
    expect(errorCode(resendRevoked)).toBe('INVITATION_REVOKED');

    const listAfterRevoke = await api('GET', '/api/teams/invitations', { cookie: adminSession });
    expect(listAfterRevoke.text).not.toContain(invitee2.email);

    // Expired invitation.
    const inv3 = await invite(adminE.cookie, teamE.id, invitee3.email);
    const token4 = await waitForOutboxToken(invitee3.email, 'invitation');
    await expireInvitationsByEmail(invitee3.email);

    const previewExpired = await api('POST', '/api/invitations/lookup', {
      cookie: invitee3.cookie,
      body: { token: token4 },
    });
    expect(previewExpired.status).toBe(200);
    expect(
      (previewExpired.json as { invitation: { status: string } }).invitation.status,
    ).toBe('EXPIRED');

    const acceptExpired = await api('POST', '/api/invitations/accept', {
      cookie: invitee3.cookie,
      body: { token: token4 },
    });
    expect(acceptExpired.status).toBe(410);
    expect(errorCode(acceptExpired)).toBe('INVITATION_EXPIRED');

    const resendExpired = await api('POST', `/api/teams/invitations/${inv3.id}/resend`, {
      cookie: adminSession,
      body: {},
    });
    expect(resendExpired.status).toBe(200);
    const token5 = await waitForOutboxToken(invitee3.email, 'invitation', token4);
    expect(token5).not.toBe(token4);
    const acceptFresh = await api('POST', '/api/invitations/accept', {
      cookie: invitee3.cookie,
      body: { token: token5 },
    });
    expect(acceptFresh.status).toBe(200);

    // Invalid email validation.
    const invalid = await api('POST', '/api/teams/invitations', {
      cookie: adminSession,
      body: { email: 'not-an-email', role: 'MEMBER' },
    });
    expect(invalid.status).toBe(422);
    expect(errorCode(invalid)).toBe('VALIDATION_ERROR');
  });

  test('API: change role, delete member, leave team, last admin rejected', async () => {
    const adminF = await registerUser('Team F Admin');
    const memberF = await registerUser('Team F Member');
    const memberF2 = await registerUser('Team F Second Member');
    userIds.push(adminF.id, memberF.id, memberF2.id);
    const teamF = await createTeam(adminF.cookie, uniqueName('Role Team'));
    teamIds.push(teamF.id);
    await addMembership(teamF.id, memberF.id, 'MEMBER');
    await addMembership(teamF.id, memberF2.id, 'MEMBER');
    const adminSession = withTeam(adminF.cookie, teamF.id);

    // The last admin may not be demoted, removed, or leave.
    const demoteLast = await api('PATCH', `/api/teams/members/${adminF.id}`, {
      cookie: adminSession,
      body: { role: 'MEMBER' },
    });
    expect(demoteLast.status).toBe(409);
    expect(errorCode(demoteLast)).toBe('LAST_ADMIN');

    const removeLast = await api('DELETE', `/api/teams/members/${adminF.id}`, {
      cookie: adminSession,
    });
    expect(removeLast.status).toBe(409);
    expect(errorCode(removeLast)).toBe('LAST_ADMIN');

    const leaveLast = await api('POST', '/api/teams/leave', {
      cookie: adminSession,
      body: {},
    });
    expect(leaveLast.status).toBe(409);
    expect(errorCode(leaveLast)).toBe('LAST_ADMIN');

    const invalidRole = await api('PATCH', `/api/teams/members/${memberF.id}`, {
      cookie: adminSession,
      body: { role: 'OWNER' },
    });
    expect(invalidRole.status).toBe(422);
    expect(errorCode(invalidRole)).toBe('VALIDATION_ERROR');

    const promote = await api('PATCH', `/api/teams/members/${memberF.id}`, {
      cookie: adminSession,
      body: { role: 'ADMIN' },
    });
    expect(promote.status).toBe(200);
    expect(
      (promote.json as { member: { userId: string; role: string } }).member.role,
    ).toBe('ADMIN');

    const missing = await api('PATCH', '/api/teams/members/does-not-exist', {
      cookie: adminSession,
      body: { role: 'ADMIN' },
    });
    expect(missing.status).toBe(404);
    expect(errorCode(missing)).toBe('MEMBER_NOT_FOUND');

    const leave = await api('POST', '/api/teams/leave', {
      cookie: adminSession,
      body: {},
    });
    expect(leave.status).toBe(200);
    expect((leave.json as { nextTeamId: string | null }).nextTeamId).toBeNull();
    const afterLeave = await api('GET', '/api/projects', {
      cookie: withTeam(adminF.cookie, teamF.id),
    });
    expect(afterLeave.status).toBe(404);
    expect(errorCode(afterLeave)).toBe('TEAM_NOT_FOUND');

    // memberF is now the last admin.
    const memberFSession = withTeam(memberF.cookie, teamF.id);
    const soleAdmin = await api('PATCH', `/api/teams/members/${memberF.id}`, {
      cookie: memberFSession,
      body: { role: 'MEMBER' },
    });
    expect(soleAdmin.status).toBe(409);
    expect(errorCode(soleAdmin)).toBe('LAST_ADMIN');

    const removeMember = await api('DELETE', `/api/teams/members/${memberF2.id}`, {
      cookie: memberFSession,
    });
    expect(removeMember.status).toBe(200);
    expect((removeMember.json as { removedUserId: string }).removedUserId).toBe(memberF2.id);
    const removedAccess = await api('GET', '/api/projects', {
      cookie: withTeam(memberF2.cookie, teamF.id),
    });
    expect(removedAccess.status).toBe(404);
    const removeAgain = await api('DELETE', `/api/teams/members/${memberF2.id}`, {
      cookie: memberFSession,
    });
    expect(removeAgain.status).toBe(404);
    expect(errorCode(removeAgain)).toBe('MEMBER_NOT_FOUND');

    // Regular members may leave the team.
    const adminG = await registerUser('Team G Admin');
    const memberG = await registerUser('Team G Member');
    userIds.push(adminG.id, memberG.id);
    const teamG = await createTeam(adminG.cookie, uniqueName('Leave Team'));
    teamIds.push(teamG.id);
    await addMembership(teamG.id, memberG.id, 'MEMBER');

    const memberLeave = await api('POST', '/api/teams/leave', {
      cookie: withTeam(memberG.cookie, teamG.id),
      body: {},
    });
    expect(memberLeave.status).toBe(200);
    expect((memberLeave.json as { nextTeamId: string | null }).nextTeamId).toBeNull();
    const memberAfterLeave = await api('GET', '/api/projects', {
      cookie: withTeam(memberG.cookie, teamG.id),
    });
    expect(memberAfterLeave.status).toBe(404);

    const adminOnlyLeave = await api('POST', '/api/teams/leave', {
      cookie: withTeam(adminG.cookie, teamG.id),
      body: {},
    });
    expect(adminOnlyLeave.status).toBe(409);
    expect(errorCode(adminOnlyLeave)).toBe('LAST_ADMIN');
  });

  test('UI: add member directly with validation and already-member error', async ({ browser }) => {
    const adminAdd = await registerUser('Direct Add UI Admin');
    userIds.push(adminAdd.id);
    const teamAdd = await createTeam(adminAdd.cookie, uniqueName('Direct Add UI Team'));
    teamIds.push(teamAdd.id);

    const context = await browser.newContext();
    const page = await context.newPage();
    await loginViaUi(page, adminAdd.email);
    await page.goto('/members');
    await expectAxeClean(page, 'members page');

    await page.getByRole('button', { name: 'Add member', exact: true }).click();
    const dialog = page.locator('dialog[open]');
    await expect(dialog).toContainText('Add member');

    // An email that is already a team member shows a field error.
    await dialog.locator('#add-name').fill('Duplicate Member');
    await dialog.locator('#add-email').fill(adminAdd.email);
    await dialog.locator('#add-password').fill('NewMemberPass123!');
    await dialog.locator('#add-role').selectOption('MEMBER');
    await dialog.getByRole('button', { name: 'Add member', exact: true }).click();
    await expect(dialog.locator('#add-email-error')).toHaveText(
      'This email is already a team member.',
    );
    await expect(dialog.locator('#add-email')).toHaveAttribute('aria-invalid', 'true');

    // Fixing the email creates the account and adds the member immediately.
    const newName = uniqueName('Direct UI Member');
    const newEmail = uniqueEmail('direct-ui');
    await dialog.locator('#add-name').fill(newName);
    await dialog.locator('#add-email').fill(newEmail);
    await dialog.getByRole('button', { name: 'Add member', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('li.member-row', { hasText: newEmail })).toBeVisible();
    await context.close();

    // The new member can sign in with the password set by the admin.
    const added = await loginUser(newEmail, 'NewMemberPass123!');
    expect(added.email).toBe(newEmail);
  });

  test('UI: invite member, accept invitation, resend/cancel, change role, delete, leave', async ({
    browser,
  }) => {
    const invitee = await registerUser('UI Invitee Candidate');
    const mismatchUser = await registerUser('Not the Recipient');
    const inviteeEmail = invitee.email;
    const resendEmail = uniqueEmail('ui-resend');
    const revokeEmail = uniqueEmail('ui-revoke');
    userIds.push(invitee.id, mismatchUser.id);

    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    await loginViaUi(adminPage, admin.email);
    await adminPage.goto('/members');
    await expectAxeClean(adminPage, 'members page');

    // Invite a member through the dialog.
    await adminPage.getByRole('button', { name: 'Invite member', exact: true }).click();
    const inviteDialog = adminPage.locator('dialog[open]');
    await expect(inviteDialog).toContainText('Invite member');
    await inviteDialog.locator('#invite-email').fill(inviteeEmail);
    await inviteDialog.locator('#invite-role').selectOption('MEMBER');
    await inviteDialog.getByRole('button', { name: 'Send invitation', exact: true }).click();
    await expect(inviteDialog).toBeHidden();
    await expect(adminPage.locator('li.member-row', { hasText: inviteeEmail })).toBeVisible();
    const inviteToken = await waitForOutboxToken(inviteeEmail, 'invitation');

    // The recipient opens the invitation link and accepts it.
    const inviteeContext = await browser.newContext();
    const inviteePage = await inviteeContext.newPage();
    await loginViaUi(inviteePage, inviteeEmail);
    await inviteePage.goto(`/invitation#token=${inviteToken}`);
    await expect(inviteePage.locator('h1')).toHaveText('Team invitation');
    await expect(inviteePage.getByText(teamA.name)).toBeVisible();
    await expectAxeClean(inviteePage, 'invitation page');
    await inviteePage.getByRole('button', { name: 'Accept invitation', exact: true }).click();
    await inviteePage.waitForURL((url) => url.pathname === '/projects');
    await inviteePage.goto('/members');
    await expect(inviteePage.locator('li.member-row', { hasText: invitee.name })).toBeVisible();
    await expect(inviteePage.getByRole('button', { name: 'Invite member', exact: true })).toHaveCount(0);
    await expect(inviteePage.getByLabel(`Role for ${admin.name}`)).toHaveCount(0);
    await inviteeContext.close();

    // A signed-in user with a different email sees a warning.
    const mismatchContext = await browser.newContext();
    const mismatchPage = await mismatchContext.newPage();
    await loginViaUi(mismatchPage, mismatchUser.email);
    const mismatchInvite = await invite(admin.cookie, teamA.id, uniqueEmail('mismatch'));
    const mismatchToken = await waitForOutboxToken(mismatchInvite.email, 'invitation');
    await mismatchPage.goto(`/invitation#token=${mismatchToken}`);
    await expect(mismatchPage.getByRole('alert').first()).toBeVisible();
    await expect(
      mismatchPage.getByRole('button', { name: 'Sign out and switch account' }).first(),
    ).toBeVisible();
    await mismatchContext.close();

    // Without a session: directed to sign in or register.
    const anonContext = await browser.newContext();
    const anonPage = await anonContext.newPage();
    await anonPage.goto(`/invitation#token=${mismatchToken}`);
    await expect(anonPage.getByRole('link', { name: 'Sign in to accept' })).toBeVisible();
    await expect(anonPage.getByRole('link', { name: 'Create a new account' })).toBeVisible();
    await anonContext.close();

    // Resend & cancel invitations through the UI.
    await invite(admin.cookie, teamA.id, resendEmail);
    const resendToken1 = await waitForOutboxToken(resendEmail, 'invitation');
    await invite(admin.cookie, teamA.id, revokeEmail);
    await adminPage.reload();
    await expect(adminPage.locator('li.member-row', { hasText: resendEmail })).toBeVisible();

    await adminPage.getByRole('button', { name: `Resend invitation for ${resendEmail}` }).click();
    const resendToken2 = await waitForOutboxToken(resendEmail, 'invitation', resendToken1);
    expect(resendToken2).not.toBe(resendToken1);
    const stalePreview = await api('POST', '/api/invitations/lookup', {
      cookie: admin.cookie,
      body: { token: resendToken1 },
    });
    expect(stalePreview.status).toBe(200);
    expect(
      (stalePreview.json as { invitation: { status: string } }).invitation.status,
    ).toBe('REVOKED');

    await adminPage.getByRole('button', { name: `Cancel invitation for ${revokeEmail}` }).click();
    const cancelDialog = adminPage.locator('dialog[open]');
    await expect(cancelDialog).toContainText('Cancel invitation?');
    await cancelDialog.getByRole('button', { name: 'Cancel invitation', exact: true }).click();
    await expect(cancelDialog).toBeHidden();
    await expect(adminPage.locator('li.member-row', { hasText: revokeEmail })).toHaveCount(0);

    // Change the member's role then delete them.
    const roleSelect = adminPage.getByLabel(`Role for ${invitee.name}`);
    await roleSelect.selectOption('ADMIN');
    await expect(roleSelect).toHaveValue('ADMIN');
    await roleSelect.selectOption('MEMBER');
    await expect(roleSelect).toHaveValue('MEMBER');

    await adminPage.getByRole('button', { name: `Remove ${invitee.name} from team` }).click();
    const deleteDialog = adminPage.locator('dialog[open]');
    await expect(deleteDialog).toContainText(`Delete ${invitee.name}?`);
    await deleteDialog.getByRole('button', { name: 'Delete member', exact: true }).click();
    await expect(deleteDialog).toBeHidden();
    await expect(adminPage.locator('li.member-row', { hasText: invitee.name })).toHaveCount(0);
    await adminContext.close();

    // A member leaves the team through the UI.
    const memberContext = await browser.newContext();
    const memberPage = await memberContext.newPage();
    await loginViaUi(memberPage, member.email);
    await memberPage.goto('/members');
    await memberPage.getByRole('button', { name: 'Leave team', exact: true }).click();
    const leaveDialog = memberPage.locator('dialog[open]');
    await expect(leaveDialog).toContainText(`Leave ${teamA.name}?`);
    await leaveDialog.getByRole('button', { name: 'Leave team', exact: true }).click();
    await memberPage.waitForURL((url) => url.pathname === '/projects');
    await memberContext.close();
  });
});
