import { expect, test } from '@playwright/test';
import {
  api,
  cleanupTestData,
  closeDb,
  errorCode,
  loginUser,
  loginViaUi,
  PASSWORD,
  registerUser,
  uniqueEmail,
  uniqueIp,
} from './helpers';

const NEW_PASSWORD = 'NewProfilePassword123!';

test.describe('Profile editing', () => {
  const userIds: string[] = [];

  test.afterAll(async () => {
    await cleanupTestData([], userIds);
    await closeDb();
  });

  test('API: profile update — auth, CSRF, validation, duplicate email, and password change', async () => {
    const user = await registerUser('Profile API User');
    userIds.push(user.id);
    const other = await registerUser('Other Profile User');
    userIds.push(other.id);

    // Unauthenticated and CSRF-protected.
    const noAuth = await api('PATCH', '/api/profile', {
      body: { name: 'No Auth', email: uniqueEmail('noauth') },
      ip: uniqueIp(),
    });
    expect(noAuth.status).toBe(401);
    expect(errorCode(noAuth)).toBe('UNAUTHENTICATED');

    const noOrigin = await api('PATCH', '/api/profile', {
      cookie: user.cookie,
      body: { name: 'No Origin', email: uniqueEmail('noorigin') },
      origin: null,
    });
    expect(noOrigin.status).toBe(403);
    expect(errorCode(noOrigin)).toBe('CSRF_REJECTED');

    // Validation errors.
    const invalid = await api('PATCH', '/api/profile', {
      cookie: user.cookie,
      body: { name: '', email: 'not-an-email' },
    });
    expect(invalid.status).toBe(422);
    expect(errorCode(invalid)).toBe('VALIDATION_ERROR');
    const fields = (invalid.json as { error?: { fields?: Record<string, string> } }).error?.fields;
    expect(fields?.name).toBeTruthy();
    expect(fields?.email).toBeTruthy();

    // Update name and email (normalized).
    const updatedEmail = uniqueEmail('profile-new');
    const updated = await api('PATCH', '/api/profile', {
      cookie: user.cookie,
      body: { name: '  Updated Profile Name  ', email: updatedEmail.toUpperCase() },
    });
    expect(updated.status).toBe(200);
    const updatedUser = (updated.json as { user?: { name?: string; email?: string } }).user;
    expect(updatedUser?.name).toBe('Updated Profile Name');
    expect(updatedUser?.email).toBe(updatedEmail);

    // Saving the same email again stays valid.
    const sameEmail = await api('PATCH', '/api/profile', {
      cookie: user.cookie,
      body: { name: 'Updated Profile Name', email: updatedEmail },
    });
    expect(sameEmail.status).toBe(200);

    // Another user's email is rejected.
    const duplicate = await api('PATCH', '/api/profile', {
      cookie: user.cookie,
      body: { name: 'Updated Profile Name', email: other.email },
    });
    expect(duplicate.status).toBe(409);
    expect(errorCode(duplicate)).toBe('EMAIL_TAKEN');
    expect(
      (duplicate.json as { error?: { fields?: Record<string, string> } }).error?.fields?.email,
    ).toBeTruthy();

    // Log in with the new email; keep another session open for the revocation check.
    const otherSession = await loginUser(updatedEmail, PASSWORD);

    // Password change validation and wrong current password.
    const weak = await api('POST', '/api/profile/password', {
      cookie: user.cookie,
      body: { currentPassword: PASSWORD, newPassword: 'short' },
    });
    expect(weak.status).toBe(422);
    expect(errorCode(weak)).toBe('VALIDATION_ERROR');

    const wrongCurrent = await api('POST', '/api/profile/password', {
      cookie: user.cookie,
      body: { currentPassword: 'WrongPassword123!', newPassword: NEW_PASSWORD },
      ip: uniqueIp(),
    });
    expect(wrongCurrent.status).toBe(422);
    expect(errorCode(wrongCurrent)).toBe('INVALID_CURRENT_PASSWORD');

    // Successful password change keeps the current session and revokes others.
    const changed = await api('POST', '/api/profile/password', {
      cookie: user.cookie,
      body: { currentPassword: PASSWORD, newPassword: NEW_PASSWORD },
      ip: uniqueIp(),
    });
    expect(changed.status).toBe(200);

    const currentSession = await api('GET', '/api/notifications', { cookie: user.cookie });
    expect(currentSession.status).toBe(200);
    const revokedSession = await api('GET', '/api/notifications', { cookie: otherSession.cookie });
    expect(revokedSession.status).toBe(401);

    const oldLogin = await api('POST', '/api/auth/login', {
      body: { email: updatedEmail, password: PASSWORD },
      ip: uniqueIp(),
    });
    expect(oldLogin.status).toBe(401);
    const newLogin = await loginUser(updatedEmail, NEW_PASSWORD);

    // Failed current-password attempts are rate limited per user+IP.
    const ip = uniqueIp();
    for (let i = 0; i < 5; i += 1) {
      const attempt = await api('POST', '/api/profile/password', {
        cookie: newLogin.cookie,
        body: { currentPassword: 'StillWrong123!', newPassword: 'AnotherNew123!' },
        ip,
      });
      expect(attempt.status, `attempt #${i + 1}`).toBe(422);
    }
    const blocked = await api('POST', '/api/profile/password', {
      cookie: newLogin.cookie,
      body: { currentPassword: NEW_PASSWORD, newPassword: 'AnotherNew123!' },
      ip,
    });
    expect(blocked.status).toBe(429);
    expect(errorCode(blocked)).toBe('RATE_LIMITED');
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);
  });

  test('UI: edit profile from the account menu and change password', async ({ browser }) => {
    const user = await registerUser('Profile UI User');
    userIds.push(user.id);
    const context = await browser.newContext({
      extraHTTPHeaders: { 'x-forwarded-for': uniqueIp() },
    });
    const page = await context.newPage();
    try {
      await loginViaUi(page, user.email);
      await page.locator('.profile-trigger').click();
      await page.getByRole('link', { name: 'Profile settings' }).click();
      await page.waitForURL('**/profile');
      await expect(page.locator('h1')).toHaveText('Profile');

      // Profile details: validation, then successful update reflected in the shell.
      await page.fill('#profile-name', '');
      await page.fill('#profile-email', 'not-an-email');
      await page.getByRole('button', { name: 'Save changes' }).click();
      await expect(page.locator('#profile-name-error')).toContainText('Name is required.');
      await expect(page.locator('#profile-email-error')).toContainText('Invalid email format.');

      const nextEmail = uniqueEmail('profile-ui-new');
      await page.fill('#profile-name', 'Profile UI Updated');
      await page.fill('#profile-email', nextEmail);
      await page.getByRole('button', { name: 'Save changes' }).click();
      await expect(page.locator('.form-alert.success')).toContainText('Profile updated.');
      await expect(page.locator('.profile-text strong')).toHaveText('Profile UI Updated');
      await expect(page.locator('#profile-email')).toHaveValue(nextEmail);

      // Password change: mismatch, wrong current password, then success.
      await page.fill('#profile-current-password', PASSWORD);
      await page.fill('#profile-new-password', NEW_PASSWORD);
      await page.fill('#profile-confirm-password', 'Mismatch12345!');
      await page.getByRole('button', { name: 'Change password' }).click();
      await expect(page.locator('#profile-confirm-password-error')).toContainText(
        'Password confirmation does not match.',
      );

      await page.fill('#profile-confirm-password', NEW_PASSWORD);
      await page.fill('#profile-current-password', 'WrongPassword123!');
      await page.getByRole('button', { name: 'Change password' }).click();
      await expect(page.locator('#profile-current-password-error')).toContainText(
        'Current password is incorrect.',
      );

      await page.fill('#profile-current-password', PASSWORD);
      await page.getByRole('button', { name: 'Change password' }).click();
      await expect(
        page.locator('#profile-password-form .form-alert.success'),
      ).toContainText('Password updated.');
      await expect(page.locator('#profile-current-password')).toHaveValue('');
      await expect(page.locator('#profile-new-password')).toHaveValue('');
      await expect(page.locator('#profile-confirm-password')).toHaveValue('');
    } finally {
      await context.close();
    }
  });
});
