import { expect, test } from '@playwright/test';
import {
  api,
  cleanupTestData,
  cleanupUsersByEmail,
  closeDb,
  errorCode,
  expirePasswordResetTokens,
  loginUser,
  loginViaUi,
  PASSWORD,
  registerUser,
  uniqueEmail,
  uniqueIp,
  waitForOutboxToken,
} from './helpers';

const NEW_PASSWORD = 'NewPassword12345!';

test.describe('Authentication (F1, F2)', () => {
  const userIds: string[] = [];
  const emails: string[] = [];

  test.afterAll(async () => {
    await cleanupUsersByEmail(emails);
    await cleanupTestData([], userIds);
    await closeDb();
  });

  test('API: register — 422 validation, 409 duplicate email, rate limit 10/hour per IP', async () => {
    const email = uniqueEmail('register');
    emails.push(email);

    const invalid = await api('POST', '/api/auth/register', {
      body: { name: '', email: 'not-an-email', password: 'short' },
      ip: uniqueIp(),
    });
    expect(invalid.status).toBe(422);
    expect(errorCode(invalid)).toBe('VALIDATION_ERROR');
    const fields = (invalid.json as { error?: { fields?: Record<string, string> } }).error?.fields;
    expect(fields?.name).toBeTruthy();
    expect(fields?.email).toBeTruthy();
    expect(fields?.password).toBeTruthy();

    const ok = await api('POST', '/api/auth/register', {
      body: { name: 'Register User', email, password: PASSWORD },
      ip: uniqueIp(),
    });
    expect(ok.status).toBe(201);
    const userId = (ok.json as { user?: { id?: string; email?: string } }).user;
    expect(userId?.email).toBe(email);
    if (userId?.id) userIds.push(userId.id);

    const duplicate = await api('POST', '/api/auth/register', {
      body: { name: 'Duplicate', email: email.toUpperCase(), password: PASSWORD },
      ip: uniqueIp(),
    });
    expect(duplicate.status).toBe(409);
    expect(errorCode(duplicate)).toBe('EMAIL_TAKEN');

    // Registration rate limit: 10 attempts per IP per hour (counted before validation).
    const limitIp = uniqueIp();
    for (let i = 0; i < 10; i += 1) {
      const attempt = await api('POST', '/api/auth/register', {
        body: { name: '', email: 'x', password: '1' },
        ip: limitIp,
      });
      expect(attempt.status, `attempt #${i + 1}`).toBe(422);
    }
    const blocked = await api('POST', '/api/auth/register', {
      body: { name: 'Blocked', email: uniqueEmail('blocked'), password: PASSWORD },
      ip: limitIp,
    });
    expect(blocked.status).toBe(429);
    expect(errorCode(blocked)).toBe('RATE_LIMITED');
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);
  });

  test('API: login — 401 invalid credentials, rate limit 5 failures/15 minutes per email+IP, logout requires Origin', async () => {
    const user = await registerUser('Login User');
    userIds.push(user.id);
    emails.push(user.email);

    const ip = uniqueIp();
    for (let i = 0; i < 5; i += 1) {
      const failed = await api('POST', '/api/auth/login', {
        body: { email: user.email, password: 'WrongOnce123!' },
        ip,
      });
      expect(failed.status, `failure #${i + 1}`).toBe(401);
      expect(errorCode(failed)).toBe('INVALID_CREDENTIALS');
    }
    const blocked = await api('POST', '/api/auth/login', {
      body: { email: user.email, password: PASSWORD },
      ip,
    });
    expect(blocked.status).toBe(429);
    expect(errorCode(blocked)).toBe('RATE_LIMITED');
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);

    // Other IPs are unaffected.
    const fresh = await loginUser(user.email, PASSWORD, uniqueIp());
    const notifications = await api('GET', '/api/notifications', { cookie: fresh.cookie });
    expect(notifications.status).toBe(200);

    const unknown = await api('POST', '/api/auth/login', {
      body: { email: uniqueEmail('ghost'), password: PASSWORD },
      ip: uniqueIp(),
    });
    expect(unknown.status).toBe(401);
    expect(errorCode(unknown)).toBe('INVALID_CREDENTIALS');

    const noOrigin = await api('POST', '/api/auth/logout', {
      cookie: fresh.cookie,
      origin: null,
    });
    expect(noOrigin.status).toBe(403);
    expect(errorCode(noOrigin)).toBe('CSRF_REJECTED');

    const logout = await api('POST', '/api/auth/logout', { cookie: fresh.cookie });
    expect(logout.status).toBe(200);
    const after = await api('GET', '/api/notifications', { cookie: fresh.cookie });
    expect(after.status).toBe(401);
  });

  test('API: forgot & reset password — single-use token, old token invalidated, sessions revoked, rate limit 3/hour', async () => {
    const user = await registerUser('Reset User');
    userIds.push(user.id);
    emails.push(user.email);

    const forgot1 = await api('POST', '/api/auth/forgot-password', {
      body: { email: user.email },
      ip: uniqueIp(),
    });
    expect(forgot1.status).toBe(200);
    const token1 = await waitForOutboxToken(user.email, 'reset');

    const forgot2 = await api('POST', '/api/auth/forgot-password', {
      body: { email: user.email },
      ip: uniqueIp(),
    });
    expect(forgot2.status).toBe(200);
    const token2 = await waitForOutboxToken(user.email, 'reset', token1);
    expect(token2).not.toBe(token1);

    const stale = await api('POST', '/api/auth/reset-password', {
      body: { token: token1, password: NEW_PASSWORD },
      ip: uniqueIp(),
    });
    expect(stale.status).toBe(400);
    expect(errorCode(stale)).toBe('INVALID_RESET_TOKEN');

    const weak = await api('POST', '/api/auth/reset-password', {
      body: { token: token2, password: 'short' },
      ip: uniqueIp(),
    });
    expect(weak.status).toBe(422);
    expect(errorCode(weak)).toBe('VALIDATION_ERROR');

    const reset = await api('POST', '/api/auth/reset-password', {
      body: { token: token2, password: NEW_PASSWORD },
      ip: uniqueIp(),
    });
    expect(reset.status).toBe(200);
    expect((reset.json as { redirectTo?: string }).redirectTo).toBe('/login?status=reset');

    const reuse = await api('POST', '/api/auth/reset-password', {
      body: { token: token2, password: 'AnotherOne12345!' },
      ip: uniqueIp(),
    });
    expect(reuse.status).toBe(400);
    expect(errorCode(reuse)).toBe('INVALID_RESET_TOKEN');

    // All old sessions are revoked.
    const oldSession = await api('GET', '/api/projects', { cookie: user.cookie });
    expect(oldSession.status).toBe(401);

    const oldLogin = await api('POST', '/api/auth/login', {
      body: { email: user.email, password: PASSWORD },
      ip: uniqueIp(),
    });
    expect(oldLogin.status).toBe(401);
    const newLogin = await api('POST', '/api/auth/login', {
      body: { email: user.email, password: NEW_PASSWORD },
      ip: uniqueIp(),
    });
    expect(newLogin.status).toBe(200);

    // Expired tokens are rejected.
    const forgot3 = await api('POST', '/api/auth/forgot-password', {
      body: { email: user.email },
      ip: uniqueIp(),
    });
    expect(forgot3.status).toBe(200);
    const token3 = await waitForOutboxToken(user.email, 'reset', token2);
    await expirePasswordResetTokens(user.id);
    const expired = await api('POST', '/api/auth/reset-password', {
      body: { token: token3, password: 'Expired12345!' },
      ip: uniqueIp(),
    });
    expect(expired.status).toBe(400);
    expect(errorCode(expired)).toBe('INVALID_RESET_TOKEN');

    // Unknown emails still return 200 with the same generic message.
    const unknownEmail = uniqueEmail('unknown');
    const unknown = await api('POST', '/api/auth/forgot-password', {
      body: { email: unknownEmail },
      ip: uniqueIp(),
    });
    expect(unknown.status).toBe(200);
    expect((unknown.json as { message?: string }).message).toBe(
      (forgot1.json as { message?: string }).message,
    );

    // Forgot-password rate limit: 3 requests per email+IP per hour.
    const limitEmail = uniqueEmail('limit-forgot');
    const limitIp = uniqueIp();
    for (let i = 0; i < 3; i += 1) {
      const res = await api('POST', '/api/auth/forgot-password', {
        body: { email: limitEmail },
        ip: limitIp,
      });
      expect(res.status, `forgot #${i + 1}`).toBe(200);
    }
    const blocked = await api('POST', '/api/auth/forgot-password', {
      body: { email: limitEmail },
      ip: limitIp,
    });
    expect(blocked.status).toBe(429);
    expect(errorCode(blocked)).toBe('RATE_LIMITED');
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);
  });

  test('UI: register, sign out, failed login then successful login', async ({ browser }) => {
    const email = uniqueEmail('ui-auth');
    emails.push(email);
    const context = await browser.newContext({
      extraHTTPHeaders: { 'x-forwarded-for': uniqueIp() },
    });
    const page = await context.newPage();

    await page.goto('/register');
    await page.fill('#register-name', 'UI User');
    await page.fill('#register-email', email);
    await page.fill('#register-password', PASSWORD);
    await page.fill('#register-password-confirm', 'Different12345!');
    await page.getByRole('button', { name: 'Create account', exact: true }).click();
    await expect(page.getByText('Password confirmation does not match.')).toBeVisible();
    await expect(page).toHaveURL(/\/register$/);

    await page.fill('#register-password-confirm', PASSWORD);
    await page.getByRole('button', { name: 'Create account', exact: true }).click();
    await page.waitForURL((url) => !url.pathname.startsWith('/register'));
    await expect(page.locator('h1')).toBeVisible();

    // Sign out via the account menu.
    await page.locator('.profile-trigger').click();
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    const dialog = page.locator('dialog[open]');
    await expect(dialog).toContainText('Sign out of your account?');
    await dialog.getByRole('button', { name: 'Sign out', exact: true }).click();
    await page.waitForURL('**/login?status=logout');

    // Failed login.
    await page.fill('#login-email', email);
    await page.fill('#login-password', 'WrongOnce123!');
    await page.getByRole('button', { name: /^Sign in$/ }).click();
    await expect(page.locator('.form-alert.error')).toContainText('Invalid email or password.');
    await expect(page).toHaveURL(/\/login(\?.*)?$/);

    // Successful login.
    await page.fill('#login-password', PASSWORD);
    await page.getByRole('button', { name: /^Sign in$/ }).click();
    await page.waitForURL((url) => !url.pathname.startsWith('/login'));
    await expect(page.locator('h1')).toBeVisible();

    await context.close();
  });

  test('UI: forgot password → reset via email link → sign in with new password', async ({
    browser,
  }) => {
    const user = await registerUser('Reset UI User');
    userIds.push(user.id);
    emails.push(user.email);

    const context = await browser.newContext({
      extraHTTPHeaders: { 'x-forwarded-for': uniqueIp() },
    });
    const page = await context.newPage();

    await page.goto('/forgot-password');
    await page.fill('#forgot-email', user.email);
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByRole('status')).toBeVisible();

    const token = await waitForOutboxToken(user.email, 'reset');
    await page.goto(`/reset-password#token=${token}`);
    await page.fill('#reset-password', NEW_PASSWORD);
    await page.fill('#reset-password-confirm', NEW_PASSWORD);
    await page.getByRole('button', { name: 'Save new password' }).click();
    await page.waitForURL('**/login?status=reset');

    await loginViaUi(page, user.email, NEW_PASSWORD);
    await expect(page.locator('h1')).toBeVisible();

    // A token that has already been used is rejected and shows an error.
    await page.goto(`/reset-password#token=${token}`);
    await page.fill('#reset-password', 'OtherPassword12345!');
    await page.fill('#reset-password-confirm', 'OtherPassword12345!');
    await page.getByRole('button', { name: 'Save new password' }).click();
    await expect(page.locator('.form-alert.error')).toBeVisible();
    await expect(page).toHaveURL(/\/reset-password/);

    // Without a token, an error is also shown after submitting.
    await page.goto('/reset-password');
    await page.fill('#reset-password', NEW_PASSWORD);
    await page.fill('#reset-password-confirm', NEW_PASSWORD);
    await page.getByRole('button', { name: 'Save new password' }).click();
    await expect(page.locator('.form-alert.error')).toBeVisible();

    await context.close();
  });
});
