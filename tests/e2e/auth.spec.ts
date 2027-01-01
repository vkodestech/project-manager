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

const NEW_PASSWORD = 'SandiBaru12345!';

test.describe('Autentikasi (F1, F2)', () => {
  const userIds: string[] = [];
  const emails: string[] = [];

  test.afterAll(async () => {
    await cleanupUsersByEmail(emails);
    await cleanupTestData([], userIds);
    await closeDb();
  });

  test('API: daftar — validasi 422, email duplikat 409, rate limit 10/jam per IP', async () => {
    const email = uniqueEmail('daftar');
    emails.push(email);

    const invalid = await api('POST', '/api/auth/register', {
      body: { name: '', email: 'bukan-email', password: 'pendek' },
      ip: uniqueIp(),
    });
    expect(invalid.status).toBe(422);
    expect(errorCode(invalid)).toBe('VALIDATION_ERROR');
    const fields = (invalid.json as { error?: { fields?: Record<string, string> } }).error?.fields;
    expect(fields?.name).toBeTruthy();
    expect(fields?.email).toBeTruthy();
    expect(fields?.password).toBeTruthy();

    const ok = await api('POST', '/api/auth/register', {
      body: { name: 'Pengguna Daftar', email, password: PASSWORD },
      ip: uniqueIp(),
    });
    expect(ok.status).toBe(201);
    const userId = (ok.json as { user?: { id?: string; email?: string } }).user;
    expect(userId?.email).toBe(email);
    if (userId?.id) userIds.push(userId.id);

    const duplicate = await api('POST', '/api/auth/register', {
      body: { name: 'Duplikat', email: email.toUpperCase(), password: PASSWORD },
      ip: uniqueIp(),
    });
    expect(duplicate.status).toBe(409);
    expect(errorCode(duplicate)).toBe('EMAIL_TAKEN');

    // Rate limit pendaftaran: 10 percobaan per IP per jam (dihitung sebelum validasi).
    const limitIp = uniqueIp();
    for (let i = 0; i < 10; i += 1) {
      const attempt = await api('POST', '/api/auth/register', {
        body: { name: '', email: 'x', password: '1' },
        ip: limitIp,
      });
      expect(attempt.status, `percobaan ke-${i + 1}`).toBe(422);
    }
    const blocked = await api('POST', '/api/auth/register', {
      body: { name: 'Diblokir', email: uniqueEmail('blok'), password: PASSWORD },
      ip: limitIp,
    });
    expect(blocked.status).toBe(429);
    expect(errorCode(blocked)).toBe('RATE_LIMITED');
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);
  });

  test('API: login — kredensial salah 401, rate limit 5 gagal/15 menit per email+IP, logout wajib Origin', async () => {
    const user = await registerUser('Pengguna Login');
    userIds.push(user.id);
    emails.push(user.email);

    const ip = uniqueIp();
    for (let i = 0; i < 5; i += 1) {
      const failed = await api('POST', '/api/auth/login', {
        body: { email: user.email, password: 'SalahSekali123!' },
        ip,
      });
      expect(failed.status, `gagal ke-${i + 1}`).toBe(401);
      expect(errorCode(failed)).toBe('INVALID_CREDENTIALS');
    }
    const blocked = await api('POST', '/api/auth/login', {
      body: { email: user.email, password: PASSWORD },
      ip,
    });
    expect(blocked.status).toBe(429);
    expect(errorCode(blocked)).toBe('RATE_LIMITED');
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);

    // IP lain tidak terpengaruh.
    const fresh = await loginUser(user.email, PASSWORD, uniqueIp());
    const notifications = await api('GET', '/api/notifications', { cookie: fresh.cookie });
    expect(notifications.status).toBe(200);

    const unknown = await api('POST', '/api/auth/login', {
      body: { email: uniqueEmail('hantu'), password: PASSWORD },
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

  test('API: lupa & reset kata sandi — token sekali pakai, token lama batal, sesi dicabut, rate limit 3/jam', async () => {
    const user = await registerUser('Pengguna Reset');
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
      body: { token: token2, password: 'pendek' },
      ip: uniqueIp(),
    });
    expect(weak.status).toBe(422);
    expect(errorCode(weak)).toBe('VALIDATION_ERROR');

    const reset = await api('POST', '/api/auth/reset-password', {
      body: { token: token2, password: NEW_PASSWORD },
      ip: uniqueIp(),
    });
    expect(reset.status).toBe(200);
    expect((reset.json as { redirectTo?: string }).redirectTo).toBe('/masuk?status=reset');

    const reuse = await api('POST', '/api/auth/reset-password', {
      body: { token: token2, password: 'LainLagi12345!' },
      ip: uniqueIp(),
    });
    expect(reuse.status).toBe(400);
    expect(errorCode(reuse)).toBe('INVALID_RESET_TOKEN');

    // Semua sesi lama dicabut.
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

    // Token kedaluwarsa ditolak.
    const forgot3 = await api('POST', '/api/auth/forgot-password', {
      body: { email: user.email },
      ip: uniqueIp(),
    });
    expect(forgot3.status).toBe(200);
    const token3 = await waitForOutboxToken(user.email, 'reset', token2);
    await expirePasswordResetTokens(user.id);
    const expired = await api('POST', '/api/auth/reset-password', {
      body: { token: token3, password: 'Kedaluwarsa12345!' },
      ip: uniqueIp(),
    });
    expect(expired.status).toBe(400);
    expect(errorCode(expired)).toBe('INVALID_RESET_TOKEN');

    // Email tak dikenal tetap 200 dengan pesan generik yang sama.
    const unknownEmail = uniqueEmail('takdikenal');
    const unknown = await api('POST', '/api/auth/forgot-password', {
      body: { email: unknownEmail },
      ip: uniqueIp(),
    });
    expect(unknown.status).toBe(200);
    expect((unknown.json as { message?: string }).message).toBe(
      (forgot1.json as { message?: string }).message,
    );

    // Rate limit lupa kata sandi: 3 permintaan per email+IP per jam.
    const limitEmail = uniqueEmail('limit-lupa');
    const limitIp = uniqueIp();
    for (let i = 0; i < 3; i += 1) {
      const res = await api('POST', '/api/auth/forgot-password', {
        body: { email: limitEmail },
        ip: limitIp,
      });
      expect(res.status, `lupa ke-${i + 1}`).toBe(200);
    }
    const blocked = await api('POST', '/api/auth/forgot-password', {
      body: { email: limitEmail },
      ip: limitIp,
    });
    expect(blocked.status).toBe(429);
    expect(errorCode(blocked)).toBe('RATE_LIMITED');
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);
  });

  test('UI: daftar, keluar, login gagal lalu berhasil', async ({ browser }) => {
    const email = uniqueEmail('ui-auth');
    emails.push(email);
    const context = await browser.newContext({
      extraHTTPHeaders: { 'x-forwarded-for': uniqueIp() },
    });
    const page = await context.newPage();

    await page.goto('/daftar');
    await page.fill('#register-name', 'Pengguna UI');
    await page.fill('#register-email', email);
    await page.fill('#register-password', PASSWORD);
    await page.fill('#register-password-confirm', 'Berbeda12345!');
    await page.getByRole('button', { name: 'Daftar', exact: true }).click();
    await expect(page.getByText('Konfirmasi kata sandi tidak cocok.')).toBeVisible();
    await expect(page).toHaveURL(/\/daftar$/);

    await page.fill('#register-password-confirm', PASSWORD);
    await page.getByRole('button', { name: 'Daftar', exact: true }).click();
    await page.waitForURL((url) => !url.pathname.startsWith('/daftar'));
    await expect(page.locator('h1')).toBeVisible();

    // Keluar lewat menu akun.
    await page.locator('.profil-pemicu').click();
    await page.getByRole('button', { name: 'Keluar', exact: true }).click();
    const dialog = page.locator('dialog[open]');
    await expect(dialog).toContainText('Keluar dari akun?');
    await dialog.getByRole('button', { name: 'Keluar', exact: true }).click();
    await page.waitForURL('**/masuk?status=logout');

    // Login salah.
    await page.fill('#login-email', email);
    await page.fill('#login-password', 'SalahSekali123!');
    await page.getByRole('button', { name: /^Masuk$/ }).click();
    await expect(page.locator('.form-alert.galat')).toContainText('Email atau kata sandi salah.');
    await expect(page).toHaveURL(/\/masuk(\?.*)?$/);

    // Login benar.
    await page.fill('#login-password', PASSWORD);
    await page.getByRole('button', { name: /^Masuk$/ }).click();
    await page.waitForURL((url) => !url.pathname.startsWith('/masuk'));
    await expect(page.locator('h1')).toBeVisible();

    await context.close();
  });

  test('UI: lupa kata sandi → atur ulang lewat tautan email → login dengan sandi baru', async ({
    browser,
  }) => {
    const user = await registerUser('Pengguna Reset UI');
    userIds.push(user.id);
    emails.push(user.email);

    const context = await browser.newContext({
      extraHTTPHeaders: { 'x-forwarded-for': uniqueIp() },
    });
    const page = await context.newPage();

    await page.goto('/lupa-kata-sandi');
    await page.fill('#forgot-email', user.email);
    await page.getByRole('button', { name: 'Kirim tautan atur ulang' }).click();
    await expect(page.getByRole('status')).toBeVisible();

    const token = await waitForOutboxToken(user.email, 'reset');
    await page.goto(`/atur-ulang-kata-sandi#token=${token}`);
    await page.fill('#reset-password', NEW_PASSWORD);
    await page.fill('#reset-password-confirm', NEW_PASSWORD);
    await page.getByRole('button', { name: 'Simpan kata sandi baru' }).click();
    await page.waitForURL('**/masuk?status=reset');

    await loginViaUi(page, user.email, NEW_PASSWORD);
    await expect(page.locator('h1')).toBeVisible();

    // Token yang sudah dipakai ditolak dan menampilkan galat.
    await page.goto(`/atur-ulang-kata-sandi#token=${token}`);
    await page.fill('#reset-password', 'SandiLain12345!');
    await page.fill('#reset-password-confirm', 'SandiLain12345!');
    await page.getByRole('button', { name: 'Simpan kata sandi baru' }).click();
    await expect(page.locator('.form-alert.galat')).toBeVisible();
    await expect(page).toHaveURL(/\/atur-ulang-kata-sandi/);

    // Tanpa token juga menampilkan galat setelah dikirim.
    await page.goto('/atur-ulang-kata-sandi');
    await page.fill('#reset-password', NEW_PASSWORD);
    await page.fill('#reset-password-confirm', NEW_PASSWORD);
    await page.getByRole('button', { name: 'Simpan kata sandi baru' }).click();
    await expect(page.locator('.form-alert.galat')).toBeVisible();

    await context.close();
  });
});
