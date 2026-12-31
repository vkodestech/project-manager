import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const TEMA = ['light', 'dark'] as const;
const TAMPILAN = [
  { nama: 'hp-390', width: 390, height: 844 },
  { nama: 'desktop-1280', width: 1280, height: 900 },
];

for (const tampilan of TAMPILAN) {
  for (const tema of TEMA) {
    test(`axe smoke ${tampilan.nama} tema ${tema}`, async ({ browser }) => {
      const konteks = await browser.newContext({
        viewport: { width: tampilan.width, height: tampilan.height },
      });
      await konteks.addCookies([
        { name: 'vk-tema', value: tema, url: 'http://127.0.0.1:3010' },
      ]);
      const halaman = await konteks.newPage();
      await halaman.goto('/');
      await halaman.waitForLoadState('networkidle');

      const hasil = await new AxeBuilder({ page: halaman })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();

      expect(hasil.violations).toEqual([]);
      await konteks.close();
    });
  }
}
