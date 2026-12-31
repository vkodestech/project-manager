import { expect, test } from '@playwright/test';

test.describe('rail sidebar desktop', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test('toggle ciut 72px, aria, hamburger tetap membuka drawer, cookie persisten', async ({ page }) => {
    await page.goto('/');
    const samping = page.locator('aside.side-desktop');
    await expect(samping).toBeVisible();

    const ciutkan = page.getByRole('button', { name: 'Ciutkan sidebar' });
    await expect(ciutkan).toHaveAttribute('aria-expanded', 'true');
    await expect(ciutkan).toHaveAttribute('aria-controls', 'nav-samping');
    await ciutkan.click();

    await expect(page.locator('html')).toHaveAttribute('data-side', 'ciut');
    await expect(page.getByRole('button', { name: 'Lebarkan sidebar' })).toHaveAttribute('aria-expanded', 'false');

    const kotak = await samping.boundingBox();
    expect(kotak).not.toBeNull();
    expect(Math.round(kotak!.width)).toBe(72);

    await expect(samping.getByRole('link', { name: 'Karyawan' })).toBeVisible();
    await expect(samping.getByRole('link', { name: 'Kehadiran (5)' })).toBeVisible();
    await expect(samping.locator('.nav-item > span:not(.nav-lencana)').first()).toBeHidden();
    await expect(samping.locator('.ruang')).toBeHidden();

    const menu = page.locator('.topbar-menu');
    await expect(menu).toBeVisible();
    await menu.click();

    const drawer = page.getByRole('dialog', { name: 'Menu navigasi' });
    await expect(drawer).toBeVisible();
    await expect(drawer.locator('.side-toggle')).toHaveCount(0);
    await expect(drawer.locator('.ruang')).toBeVisible();
    await expect(drawer.locator('.ruang-teks')).toBeVisible();
    await expect(drawer.getByRole('link', { name: 'Ringkasan', exact: true })).toBeVisible();
    await drawer.getByRole('button', { name: 'Tutup menu' }).click();
    await expect(drawer).toBeHidden();

    const cookie = (await page.context().cookies()).find((c) => c.name === 'vk-side');
    expect(cookie?.value).toBe('ciut');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-side', 'ciut');
    const kotakUlang = await samping.boundingBox();
    expect(Math.round(kotakUlang!.width)).toBe(72);

    await page.getByRole('button', { name: 'Lebarkan sidebar' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-side', 'lebar');
    const kotakLebar = await samping.boundingBox();
    expect(kotakLebar!.width).toBeGreaterThan(200);
  });
});

test.describe('responsif ponsel', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('sidebar tersembunyi, drawer penuh, target sentuh ≥44px, tanpa overflow', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('aside.side-desktop')).toBeHidden();
    await expect(page.locator('.dock')).toBeVisible();

    const menu = page.locator('.topbar-menu');
    await expect(menu).toBeVisible();
    const kotakMenu = await menu.boundingBox();
    expect(kotakMenu!.height).toBeGreaterThanOrEqual(44);
    expect(kotakMenu!.width).toBeGreaterThanOrEqual(44);

    await menu.click();
    const drawer = page.getByRole('dialog', { name: 'Menu navigasi' });
    await expect(drawer).toBeVisible();
    await expect(drawer.locator('.side-toggle')).toHaveCount(0);
    const kecil = drawer.locator('.bantuan-kartu .tombol-kecil');
    await expect
      .poll(async () => (await kecil.boundingBox())?.height ?? 0)
      .toBeGreaterThanOrEqual(44);
    await drawer.locator('.ruang-pemicu').click();
    const opsiRuang = drawer.getByRole('option').first();
    await expect(opsiRuang).toBeVisible();
    await expect
      .poll(async () => (await opsiRuang.boundingBox())?.height ?? 0)
      .toBeGreaterThanOrEqual(44);
    await page.keyboard.press('Escape');
    await expect(drawer.locator('.ruang-menu')).toBeHidden();
    const item = drawer.getByRole('link', { name: 'Karyawan' });
    const kotakItem = await item.boundingBox();
    expect(kotakItem!.height).toBeGreaterThanOrEqual(44);
    await item.click();
    await expect(page).toHaveURL(/\/karyawan$/);
    await expect(drawer).toBeHidden();

    await page.locator('.profil-pemicu').click();
    const menuItem = page.locator('.menu-item').first();
    await expect(menuItem).toBeVisible();
    await expect
      .poll(async () => (await menuItem.boundingBox())?.height ?? 0)
      .toBeGreaterThanOrEqual(44);
    await page.keyboard.press('Escape');

    await page.goto('/');
    const ikonKecil = page.locator('.ikon-btn.kecil').first();
    await expect(ikonKecil).toBeVisible();
    const kotakIkon = await ikonKecil.boundingBox();
    expect(kotakIkon!.width).toBeGreaterThanOrEqual(44);
    expect(kotakIkon!.height).toBeGreaterThanOrEqual(44);
    await page.goto('/');

    await page.goto('/karyawan');
    await expect(page.locator('.paginasi-tombol').first()).toBeVisible();
    const paginasi = await page.locator('.paginasi-tombol').first().boundingBox();
    expect(paginasi!.height).toBeGreaterThanOrEqual(44);
    expect(paginasi!.width).toBeGreaterThanOrEqual(44);

    await page.goto('/analitik');
    const seg = await page.locator('.seg button').first().boundingBox();
    expect(seg!.height).toBeGreaterThanOrEqual(44);

    await page.goto('/kehadiran');
    const chip = page.locator('.cip').first();
    await expect(chip).toBeVisible();
    expect((await chip.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const kalender = page.locator('.kalender-sel').first();
    expect((await kalender.boundingBox())!.height).toBeGreaterThanOrEqual(44);

    await page.goto('/pengaturan');
    const tab = page.locator('.pengaturan-tab').first();
    expect((await tab.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  });

  for (const lebar of [320, 360, 390]) {
    test(`tidak ada overflow horizontal di ${lebar}px`, async ({ page }) => {
      await page.setViewportSize({ width: lebar, height: 800 });
      for (const jalur of ['/', '/kehadiran', '/karyawan', '/penggajian', '/analitik', '/pengaturan']) {
        await page.goto(jalur);
        await page.waitForLoadState('networkidle');
        const lebih = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(lebih, `overflow ${jalur} pada ${lebar}px`).toBeLessThanOrEqual(0);
      }
    });
  }

  test('toast tutup dan pengaturan tab memenuhi target 44px', async ({ page }) => {
    await page.goto('/pengaturan');
    await page.getByRole('button', { name: 'Tampilan' }).click();
    await page.getByRole('switch', { name: 'Kurangi animasi' }).click();
    const tutup = page.locator('.toast-tutup').first();
    await expect(tutup).toBeVisible();
    const kotak = await tutup.boundingBox();
    expect(kotak!.width).toBeGreaterThanOrEqual(44);
    expect(kotak!.height).toBeGreaterThanOrEqual(44);
  });
});

test.describe('navigasi & keyboard', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test('fokus pindah ke main setelah navigasi klien, bukan saat render pertama', async ({ page }) => {
    await page.goto('/');
    expect(await page.evaluate(() => document.activeElement?.id ?? '')).not.toBe('konten');
    await page.locator('aside.side-desktop').getByRole('link', { name: 'Karyawan' }).click();
    await expect(page).toHaveURL(/\/karyawan$/);
    await expect(page.locator('#konten')).toBeFocused();
  });

  test('PemilihRuang: panah, Home, End, Escape, roving tabindex', async ({ page }) => {
    await page.goto('/');
    const pemicu = page.locator('.ruang-pemicu');
    await pemicu.click();
    const menu = page.getByRole('listbox', { name: 'Pilih ruang kerja' });
    await expect(menu).toBeVisible();

    const opsi = menu.getByRole('option');
    await expect(opsi).toHaveCount(2);
    await expect(opsi.nth(0)).toBeFocused();
    expect(await menu.locator('[role=option][tabindex="0"]').count()).toBe(1);

    await page.keyboard.press('ArrowDown');
    await expect(opsi.nth(1)).toBeFocused();
    await page.keyboard.press('End');
    await expect(opsi.nth(1)).toBeFocused();
    await page.keyboard.press('Home');
    await expect(opsi.nth(0)).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await expect(opsi.nth(1)).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(pemicu).toBeFocused();
  });

  test('palet perintah: Home, End, aria-activedescendant, Escape kembalikan fokus', async ({ page }) => {
    await page.goto('/');
    const pemicu = page.locator('.cari-pemicu');
    await pemicu.click();
    const input = page.getByRole('combobox', { name: 'Cari halaman atau karyawan' });
    await expect(input).toBeFocused();

    const jumlah = await page.locator('.palet-item').count();
    expect(jumlah).toBeGreaterThan(1);
    await page.keyboard.press('End');
    await expect(input).toHaveAttribute('aria-activedescendant', `palet-opsi-${jumlah - 1}`);
    await page.keyboard.press('Home');
    await expect(input).toHaveAttribute('aria-activedescendant', 'palet-opsi-0');
    await page.keyboard.press('ArrowDown');
    await expect(input).toHaveAttribute('aria-activedescendant', 'palet-opsi-1');
    expect(await page.locator('.palet-item[tabindex="0"]').count()).toBe(0);

    await page.keyboard.press('Escape');
    await expect(input).toBeHidden();
    await expect(pemicu).toBeFocused();
  });

  test('kurangi gerak global dari pengaturan, persisten lewat cookie, tanpa flash', async ({ page }) => {
    await page.goto('/pengaturan');
    await page.getByRole('button', { name: 'Tampilan' }).click();
    const saklar = page.getByRole('switch', { name: 'Kurangi animasi' });
    await expect(saklar).toHaveAttribute('aria-checked', 'false');
    await saklar.click();
    await expect(saklar).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('html')).toHaveAttribute('data-gerak', 'kurang');

    const cookie = (await page.context().cookies()).find((c) => c.name === 'vk-gerak');
    expect(cookie?.value).toBe('kurang');

    const animasi = await page.evaluate(() => getComputedStyle(document.querySelector('.halaman')!).animationName);
    expect(animasi).toBe('none');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-gerak', 'kurang');
    await page.getByRole('button', { name: 'Tampilan' }).click();
    await expect(page.getByRole('switch', { name: 'Kurangi animasi' })).toHaveAttribute('aria-checked', 'true');
  });

  test('404 memakai judul unik dan label select eksplisit', async ({ page }) => {
    await page.goto('/tidak-ada-halaman-ini');
    await expect(page).toHaveTitle(/Halaman tidak ditemukan/);
    await page.goto('/penggajian');
    const select = page.getByLabel('Departemen');
    await expect(select).toBeVisible();
    await page.goto('/karyawan');
    await expect(page.getByLabel('Status karyawan')).toBeVisible();
    await expect(page.getByLabel('Urutkan')).toBeVisible();
  });
});
