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
    throw new Error(`undang gagal: ${res.status} ${res.text.slice(0, 200)}`);
  }
  const invitation = (res.json as { invitation: { id: string; email: string } }).invitation;
  return invitation;
}

test.describe('Anggota & undangan tim (F4) + isolasi endpoint tim', () => {
  const userIds: string[] = [];
  const teamIds: string[] = [];

  let admin: SessionUser;
  let member: SessionUser;
  let outsider: SessionUser;
  let teamA: TeamRef;
  let teamB: TeamRef;

  test.beforeAll(async () => {
    admin = await registerUser('Admin Tim A');
    member = await registerUser('Member Tim A');
    outsider = await registerUser('Admin Tim B');
    userIds.push(admin.id, member.id, outsider.id);
    teamA = await createTeam(admin.cookie, uniqueName('Tim Alfa Anggota'));
    teamB = await createTeam(outsider.cookie, uniqueName('Tim Beta Anggota'));
    teamIds.push(teamA.id, teamB.id);
    await addMembership(teamA.id, member.id, 'MEMBER');
  });

  test.afterAll(async () => {
    await cleanupTestData(teamIds, userIds);
    await closeDb();
  });

  test('API: isolasi endpoint tim, undangan, notifikasi, dan CSRF', async () => {
    const adminSession = withTeam(admin.cookie, teamA.id);
    const memberSession = withTeam(member.cookie, teamA.id);
    const outsiderSession = withTeam(outsider.cookie, teamB.id);

    const inviteeEmail = uniqueEmail('isolasi-undang');
    const invitation = await invite(admin.cookie, teamA.id, inviteeEmail);

    // Member tim A tidak boleh memakai endpoint khusus admin.
    const memberChecks: Array<[string, string, unknown?]> = [
      ['GET', '/api/teams/invitations'],
      ['POST', '/api/teams/invitations', { email: uniqueEmail('tolak'), role: 'MEMBER' }],
      ['POST', `/api/teams/invitations/${invitation.id}/batalkan`, {}],
      ['POST', `/api/teams/invitations/${invitation.id}/kirim-ulang`, {}],
      ['PATCH', `/api/teams/members/${member.id}`, { role: 'ADMIN' }],
      ['DELETE', `/api/teams/members/${member.id}`],
    ];
    for (const [method, urlPath, body] of memberChecks) {
      const res = await api(method, urlPath, { cookie: memberSession, body });
      expect(res.status, `member ${method} ${urlPath}`).toBe(403);
      expect(errorCode(res), `member ${method} ${urlPath}`).toBe('FORBIDDEN');
    }

    // Pengguna tim lain tidak melihat undangan tim A dan tidak bisa menyentuh resource-nya.
    const outsiderList = await api('GET', '/api/teams/invitations', { cookie: outsiderSession });
    expect(outsiderList.status).toBe(200);
    expect(outsiderList.text).not.toContain(inviteeEmail);

    const outsiderChecks: Array<[string, string, unknown?]> = [
      ['POST', `/api/teams/invitations/${invitation.id}/batalkan`, {}],
      ['POST', `/api/teams/invitations/${invitation.id}/kirim-ulang`, {}],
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

    // Tidak bisa memilih tim yang bukan keanggotaannya.
    const switchTeam = await api('POST', '/api/teams/aktif', {
      cookie: outsider.cookie,
      body: { teamId: teamA.id },
    });
    expect(switchTeam.status).toBe(404);
    expect(errorCode(switchTeam)).toBe('TEAM_NOT_FOUND');

    // Undangan tim A tidak bisa diterima akun dengan email lain.
    const token = await waitForOutboxToken(inviteeEmail, 'invitation');
    const acceptOutsider = await api('POST', '/api/invitations/terima', {
      cookie: outsider.cookie,
      body: { token },
    });
    expect(acceptOutsider.status).toBe(403);
    expect(errorCode(acceptOutsider)).toBe('EMAIL_MISMATCH');

    // Notifikasi butuh sesi.
    const noSession = await api('GET', '/api/notifications');
    expect(noSession.status).toBe(401);
    expect(errorCode(noSession)).toBe('UNAUTHENTICATED');
    const notifications = await api('GET', '/api/notifications', { cookie: outsider.cookie });
    expect(notifications.status).toBe(200);
    expect((notifications.json as { items?: unknown[] }).items).toEqual([]);

    // Mutasi tim tanpa Origin ditolak CSRF.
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

  test('API: siklus undangan — normalisasi email, kirim ulang, batalkan, kedaluwarsa, sekali pakai', async () => {
    const adminE = await registerUser('Admin Tim E');
    const invitee1 = await registerUser('Undangan Satu');
    const invitee2 = await registerUser('Undangan Dua');
    const invitee3 = await registerUser('Undangan Tiga');
    userIds.push(adminE.id, invitee1.id, invitee2.id, invitee3.id);
    const teamE = await createTeam(adminE.cookie, uniqueName('Tim Undangan'));
    teamIds.push(teamE.id);
    const adminSession = withTeam(adminE.cookie, teamE.id);

    // Normalisasi email + kirim email.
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

    const preview = await api('POST', '/api/invitations/lihat', {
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

    const previewOther = await api('POST', '/api/invitations/lihat', {
      cookie: invitee2.cookie,
      body: { token: token1 },
    });
    expect(previewOther.status).toBe(200);
    expect((previewOther.json as { invitation: { emailMatch: boolean } }).invitation.emailMatch).toBe(
      false,
    );

    // Undangan ganda untuk email yang sama ditolak.
    const duplicate = await api('POST', '/api/teams/invitations', {
      cookie: adminSession,
      body: { email: invitee1.email, role: 'MEMBER' },
    });
    expect(duplicate.status).toBe(409);
    expect(errorCode(duplicate)).toBe('INVITATION_EXISTS');

    // Kirim ulang: token lama tidak berlaku.
    const resend = await api('POST', `/api/teams/invitations/${createdBody.invitation.id}/kirim-ulang`, {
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

    const oldToken = await api('POST', '/api/invitations/terima', {
      cookie: invitee1.cookie,
      body: { token: token1 },
    });
    expect(oldToken.status).toBe(409);
    expect(errorCode(oldToken)).toBe('INVITATION_REVOKED');

    // Terima undangan dengan email yang salah ditolak.
    const wrongEmail = await api('POST', '/api/invitations/terima', {
      cookie: invitee2.cookie,
      body: { token: token2 },
    });
    expect(wrongEmail.status).toBe(403);
    expect(errorCode(wrongEmail)).toBe('EMAIL_MISMATCH');

    // Terima dengan email yang benar: langsung menjadi anggota.
    const accepted = await api('POST', '/api/invitations/terima', {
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

    const reuse = await api('POST', '/api/invitations/terima', {
      cookie: invitee1.cookie,
      body: { token: token2 },
    });
    expect(reuse.status).toBe(409);
    expect(errorCode(reuse)).toBe('INVITATION_USED');

    const revokeAccepted = await api(
      'POST',
      `/api/teams/invitations/${resent.invitation.id}/batalkan`,
      { cookie: adminSession, body: {} },
    );
    expect(revokeAccepted.status).toBe(409);
    expect(errorCode(revokeAccepted)).toBe('INVITATION_ACCEPTED');

    const resendAccepted = await api(
      'POST',
      `/api/teams/invitations/${resent.invitation.id}/kirim-ulang`,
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

    // Batalkan undangan.
    const inv2 = await invite(adminE.cookie, teamE.id, invitee2.email);
    const token3 = await waitForOutboxToken(invitee2.email, 'invitation');
    const revoke = await api('POST', `/api/teams/invitations/${inv2.id}/batalkan`, {
      cookie: adminSession,
      body: {},
    });
    expect(revoke.status).toBe(200);
    const revokeAgain = await api('POST', `/api/teams/invitations/${inv2.id}/batalkan`, {
      cookie: adminSession,
      body: {},
    });
    expect(revokeAgain.status).toBe(200);

    const acceptRevoked = await api('POST', '/api/invitations/terima', {
      cookie: invitee2.cookie,
      body: { token: token3 },
    });
    expect(acceptRevoked.status).toBe(409);
    expect(errorCode(acceptRevoked)).toBe('INVITATION_REVOKED');

    const resendRevoked = await api('POST', `/api/teams/invitations/${inv2.id}/kirim-ulang`, {
      cookie: adminSession,
      body: {},
    });
    expect(resendRevoked.status).toBe(409);
    expect(errorCode(resendRevoked)).toBe('INVITATION_REVOKED');

    const listAfterRevoke = await api('GET', '/api/teams/invitations', { cookie: adminSession });
    expect(listAfterRevoke.text).not.toContain(invitee2.email);

    // Undangan kedaluwarsa.
    const inv3 = await invite(adminE.cookie, teamE.id, invitee3.email);
    const token4 = await waitForOutboxToken(invitee3.email, 'invitation');
    await expireInvitationsByEmail(invitee3.email);

    const previewExpired = await api('POST', '/api/invitations/lihat', {
      cookie: invitee3.cookie,
      body: { token: token4 },
    });
    expect(previewExpired.status).toBe(200);
    expect(
      (previewExpired.json as { invitation: { status: string } }).invitation.status,
    ).toBe('EXPIRED');

    const acceptExpired = await api('POST', '/api/invitations/terima', {
      cookie: invitee3.cookie,
      body: { token: token4 },
    });
    expect(acceptExpired.status).toBe(410);
    expect(errorCode(acceptExpired)).toBe('INVITATION_EXPIRED');

    const resendExpired = await api('POST', `/api/teams/invitations/${inv3.id}/kirim-ulang`, {
      cookie: adminSession,
      body: {},
    });
    expect(resendExpired.status).toBe(200);
    const token5 = await waitForOutboxToken(invitee3.email, 'invitation', token4);
    expect(token5).not.toBe(token4);
    const acceptFresh = await api('POST', '/api/invitations/terima', {
      cookie: invitee3.cookie,
      body: { token: token5 },
    });
    expect(acceptFresh.status).toBe(200);

    // Validasi email tidak valid.
    const invalid = await api('POST', '/api/teams/invitations', {
      cookie: adminSession,
      body: { email: 'bukan-email', role: 'MEMBER' },
    });
    expect(invalid.status).toBe(422);
    expect(errorCode(invalid)).toBe('VALIDATION_ERROR');
  });

  test('API: ubah peran, hapus anggota, keluar tim, admin terakhir ditolak', async () => {
    const adminF = await registerUser('Admin Tim F');
    const memberF = await registerUser('Member Tim F');
    const memberF2 = await registerUser('Member Dua Tim F');
    userIds.push(adminF.id, memberF.id, memberF2.id);
    const teamF = await createTeam(adminF.cookie, uniqueName('Tim Peran'));
    teamIds.push(teamF.id);
    await addMembership(teamF.id, memberF.id, 'MEMBER');
    await addMembership(teamF.id, memberF2.id, 'MEMBER');
    const adminSession = withTeam(adminF.cookie, teamF.id);

    // Admin terakhir tidak boleh diturunkan/dihapus/keluar.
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

    const leaveLast = await api('POST', '/api/teams/keluar', {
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

    const missing = await api('PATCH', '/api/teams/members/tidak-ada', {
      cookie: adminSession,
      body: { role: 'ADMIN' },
    });
    expect(missing.status).toBe(404);
    expect(errorCode(missing)).toBe('MEMBER_NOT_FOUND');

    const leave = await api('POST', '/api/teams/keluar', {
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

    // MemberF kini admin terakhir.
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

    // Member biasa boleh keluar dari tim.
    const adminG = await registerUser('Admin Tim G');
    const memberG = await registerUser('Member Tim G');
    userIds.push(adminG.id, memberG.id);
    const teamG = await createTeam(adminG.cookie, uniqueName('Tim Keluar'));
    teamIds.push(teamG.id);
    await addMembership(teamG.id, memberG.id, 'MEMBER');

    const memberLeave = await api('POST', '/api/teams/keluar', {
      cookie: withTeam(memberG.cookie, teamG.id),
      body: {},
    });
    expect(memberLeave.status).toBe(200);
    expect((memberLeave.json as { nextTeamId: string | null }).nextTeamId).toBeNull();
    const memberAfterLeave = await api('GET', '/api/projects', {
      cookie: withTeam(memberG.cookie, teamG.id),
    });
    expect(memberAfterLeave.status).toBe(404);

    const adminOnlyLeave = await api('POST', '/api/teams/keluar', {
      cookie: withTeam(adminG.cookie, teamG.id),
      body: {},
    });
    expect(adminOnlyLeave.status).toBe(409);
    expect(errorCode(adminOnlyLeave)).toBe('LAST_ADMIN');
  });

  test('UI: undang anggota, terima undangan, batalkan/kirim ulang, ubah peran, hapus, keluar', async ({
    browser,
  }) => {
    const invitee = await registerUser('Calon Anggota UI');
    const mismatchUser = await registerUser('Bukan Penerima');
    const inviteeEmail = invitee.email;
    const resendEmail = uniqueEmail('ui-resend');
    const revokeEmail = uniqueEmail('ui-revoke');
    userIds.push(invitee.id, mismatchUser.id);

    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    await loginViaUi(adminPage, admin.email);
    await adminPage.goto('/anggota');
    await expectAxeClean(adminPage, 'halaman anggota');

    // Undang anggota lewat dialog.
    await adminPage.getByRole('button', { name: 'Undang anggota' }).click();
    const undangDialog = adminPage.locator('dialog[open]');
    await expect(undangDialog).toContainText('Undang anggota');
    await undangDialog.locator('#undang-email').fill(inviteeEmail);
    await undangDialog.locator('#undang-peran').selectOption('MEMBER');
    await undangDialog.getByRole('button', { name: 'Kirim undangan' }).click();
    await expect(undangDialog).toBeHidden();
    await expect(adminPage.locator('li.anggota-baris', { hasText: inviteeEmail })).toBeVisible();
    const inviteToken = await waitForOutboxToken(inviteeEmail, 'invitation');

    // Penerima membuka tautan undangan dan menerimanya.
    const inviteeContext = await browser.newContext();
    const inviteePage = await inviteeContext.newPage();
    await loginViaUi(inviteePage, inviteeEmail);
    await inviteePage.goto(`/undangan#token=${inviteToken}`);
    await expect(inviteePage.locator('h1')).toHaveText('Undangan tim');
    await expect(inviteePage.getByText(teamA.name)).toBeVisible();
    await expectAxeClean(inviteePage, 'halaman undangan');
    await inviteePage.getByRole('button', { name: 'Terima undangan' }).click();
    await inviteePage.waitForURL((url) => url.pathname === '/proyek');
    await inviteePage.goto('/anggota');
    await expect(inviteePage.locator('li.anggota-baris', { hasText: invitee.name })).toBeVisible();
    await expect(inviteePage.getByRole('button', { name: 'Undang anggota' })).toHaveCount(0);
    await expect(inviteePage.getByLabel(`Peran ${admin.name}`)).toHaveCount(0);
    await inviteeContext.close();

    // Pengguna yang sudah masuk dengan email berbeda melihat peringatan.
    const mismatchContext = await browser.newContext();
    const mismatchPage = await mismatchContext.newPage();
    await loginViaUi(mismatchPage, mismatchUser.email);
    const mismatchInvite = await invite(admin.cookie, teamA.id, uniqueEmail('mismatch'));
    const mismatchToken = await waitForOutboxToken(mismatchInvite.email, 'invitation');
    await mismatchPage.goto(`/undangan#token=${mismatchToken}`);
    await expect(mismatchPage.getByRole('alert').first()).toBeVisible();
    await expect(
      mismatchPage.getByRole('button', { name: 'Keluar dan ganti akun' }).first(),
    ).toBeVisible();
    await mismatchContext.close();

    // Tanpa sesi: diarahkan masuk/daftar.
    const anonContext = await browser.newContext();
    const anonPage = await anonContext.newPage();
    await anonPage.goto(`/undangan#token=${mismatchToken}`);
    await expect(anonPage.getByRole('link', { name: 'Masuk untuk menerima' })).toBeVisible();
    await expect(anonPage.getByRole('link', { name: 'Daftar akun baru' })).toBeVisible();
    await anonContext.close();

    // Kirim ulang & batalkan undangan lewat UI.
    await invite(admin.cookie, teamA.id, resendEmail);
    const resendToken1 = await waitForOutboxToken(resendEmail, 'invitation');
    await invite(admin.cookie, teamA.id, revokeEmail);
    await adminPage.reload();
    await expect(adminPage.locator('li.anggota-baris', { hasText: resendEmail })).toBeVisible();

    await adminPage.getByRole('button', { name: `Kirim ulang undangan untuk ${resendEmail}` }).click();
    const resendToken2 = await waitForOutboxToken(resendEmail, 'invitation', resendToken1);
    expect(resendToken2).not.toBe(resendToken1);
    const stalePreview = await api('POST', '/api/invitations/lihat', {
      cookie: admin.cookie,
      body: { token: resendToken1 },
    });
    expect(stalePreview.status).toBe(200);
    expect(
      (stalePreview.json as { invitation: { status: string } }).invitation.status,
    ).toBe('REVOKED');

    await adminPage.getByRole('button', { name: `Batalkan undangan untuk ${revokeEmail}` }).click();
    const batalDialog = adminPage.locator('dialog[open]');
    await expect(batalDialog).toContainText('Batalkan undangan?');
    await batalDialog.getByRole('button', { name: 'Batalkan undangan' }).click();
    await expect(batalDialog).toBeHidden();
    await expect(adminPage.locator('li.anggota-baris', { hasText: revokeEmail })).toHaveCount(0);

    // Ubah peran anggota lalu hapus.
    const peranSelect = adminPage.getByLabel(`Peran ${invitee.name}`);
    await peranSelect.selectOption('ADMIN');
    await expect(peranSelect).toHaveValue('ADMIN');
    await peranSelect.selectOption('MEMBER');
    await expect(peranSelect).toHaveValue('MEMBER');

    await adminPage.getByRole('button', { name: `Hapus ${invitee.name} dari tim` }).click();
    const hapusDialog = adminPage.locator('dialog[open]');
    await expect(hapusDialog).toContainText(`Hapus ${invitee.name}?`);
    await hapusDialog.getByRole('button', { name: 'Hapus anggota' }).click();
    await expect(hapusDialog).toBeHidden();
    await expect(adminPage.locator('li.anggota-baris', { hasText: invitee.name })).toHaveCount(0);
    await adminContext.close();

    // Member keluar dari tim lewat UI.
    const memberContext = await browser.newContext();
    const memberPage = await memberContext.newPage();
    await loginViaUi(memberPage, member.email);
    await memberPage.goto('/anggota');
    await memberPage.getByRole('button', { name: 'Keluar dari tim' }).click();
    const keluarDialog = memberPage.locator('dialog[open]');
    await expect(keluarDialog).toContainText(`Keluar dari ${teamA.name}?`);
    await keluarDialog.getByRole('button', { name: 'Keluar dari tim' }).click();
    await memberPage.waitForURL((url) => url.pathname === '/proyek');
    await memberContext.close();
  });
});
