// Mengukur hasil build production di beberapa lebar viewport.
// Jalankan setelah `npm run build` dan saat `npm run start` aktif di port 3010.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:3010';
const LEBAR = [1280, 1024, 900, 761, 760, 390];

function luminans(hex) {
  const kanal = hex
    .trim()
    .replace('#', '')
    .match(/\w\w/g)
    .map((x) => parseInt(x, 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * kanal[0] + 0.7152 * kanal[1] + 0.0722 * kanal[2];
}

function kontras(a, b) {
  const l1 = luminans(a);
  const l2 = luminans(b);
  return Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100;
}

const peramban = await chromium.launch();
const hasil = { waktu: new Date().toISOString(), basis: BASE, viewport: {}, rail1280: {}, targetSentuh390: {}, kontras: {} };

for (const lebar of LEBAR) {
  const konteks = await peramban.newContext({ viewport: { width: lebar, height: 900 } });
  const halaman = await konteks.newPage();
  await halaman.goto(`${BASE}/`);
  await halaman.waitForLoadState('networkidle');
  hasil.viewport[lebar] = await halaman.evaluate(() => {
    const ukur = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return {
        display: s.display,
        lebar: Math.round(r.width * 10) / 10,
        tinggi: Math.round(r.height * 10) / 10,
      };
    };
    let minFont = Infinity;
    let minFontEl = '';
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const s = getComputedStyle(el);
      if (s.visibility === 'hidden' || s.display === 'none') continue;
      const adaTeks = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
      if (!adaTeks) continue;
      const f = parseFloat(s.fontSize);
      if (f < minFont) {
        minFont = f;
        minFontEl = `${el.tagName.toLowerCase()}${el.className ? `.${String(el.className).split(' ')[0]}` : ''}`;
      }
    }
    return {
      sideDesktop: ukur('.side-desktop'),
      topbarMenu: ukur('.topbar-menu'),
      topbarLogo: ukur('.topbar-logo'),
      dock: ukur('.dock'),
      overflowHorizontal: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      fontTerkecilPx: minFont,
      fontTerkecilEl: minFontEl,
    };
  });
  await konteks.close();
}

{
  const konteks = await peramban.newContext({ viewport: { width: 1280, height: 900 } });
  const halaman = await konteks.newPage();
  await halaman.goto(`${BASE}/`);
  await halaman.getByRole('button', { name: 'Ciutkan sidebar' }).click();
  await halaman.waitForTimeout(250);
  const sisi = await halaman.evaluate(() => {
    const aside = document.querySelector('.side-desktop');
    const r = aside.getBoundingClientRect();
    const menu = document.querySelector('.topbar-menu');
    const nav = [...document.querySelectorAll('.side-desktop .nav-item')];
    return {
      lebarSidebar: Math.round(r.width * 10) / 10,
      dataSide: document.documentElement.dataset.side,
      topbarMenuDisplay: getComputedStyle(menu).display,
      navDenganAriaLabel: nav.filter((a) => a.getAttribute('aria-label')).length,
      navDenganTitle: nav.filter((a) => a.getAttribute('title')).length,
      totalNav: nav.length,
      ruangTersembunyi: getComputedStyle(document.querySelector('.side-desktop .ruang')).display === 'none',
    };
  });
  await halaman.locator('.topbar-menu').click();
  const drawer = halaman.getByRole('dialog', { name: 'Menu navigasi' });
  await drawer.waitFor();
  const lebarDrawer = await drawer.locator('.side-ponsel').evaluate((el) => Math.round(el.getBoundingClientRect().width));
  const ruangDiDrawer = await drawer.locator('.ruang').isVisible();
  hasil.rail1280 = { ...sisi, lebarDrawerPx: lebarDrawer, ruangDiDrawer };
  await konteks.close();
}

{
  const konteks = await peramban.newContext({ viewport: { width: 390, height: 844 } });
  const halaman = await konteks.newPage();
  const ukur = async (jalur, selektor) => {
    await halaman.goto(`${BASE}${jalur}`);
    const el = halaman.locator(selektor).first();
    await el.waitFor({ state: 'visible' });
    const kotak = await el.boundingBox();
    return { lebar: Math.round(kotak.width * 10) / 10, tinggi: Math.round(kotak.height * 10) / 10 };
  };
  hasil.targetSentuh390 = {
    topbarMenu: await ukur('/', '.topbar-menu'),
    ikonKecil: await ukur('/', '.ikon-btn.kecil'),
    paginasiTombol: await ukur('/karyawan', '.paginasi-tombol'),
    segButton: await ukur('/analitik', '.seg button'),
    cip: await ukur('/kehadiran', '.cip'),
    kalenderSel: await ukur('/kehadiran', '.kalender-sel:not(.kosong)'),
    pengaturanTab: await ukur('/pengaturan', '.pengaturan-tab'),
  };
  await halaman.goto(`${BASE}/`);
  await halaman.locator('.topbar-menu').click();
  const drawer = halaman.getByRole('dialog', { name: 'Menu navigasi' });
  await drawer.waitFor();
  const nav = drawer.getByRole('link', { name: 'Karyawan' });
  await halaman.waitForTimeout(300);
  hasil.targetSentuh390.itemDrawer = {
    lebar: Math.round((await nav.boundingBox()).width * 10) / 10,
    tinggi: Math.round((await nav.boundingBox()).height * 10) / 10,
  };
  await drawer.getByRole('button', { name: 'Tutup menu' }).click();
  await drawer.waitFor({ state: 'hidden' });
  await halaman.locator('.profil-pemicu').click();
  const menuItem = halaman.locator('.menu-item').first();
  await menuItem.waitFor();
  await halaman.waitForTimeout(250);
  hasil.targetSentuh390.menuItem = {
    lebar: Math.round((await menuItem.boundingBox()).width * 10) / 10,
    tinggi: Math.round((await menuItem.boundingBox()).height * 10) / 10,
  };
  await konteks.close();
}

for (const tema of ['light', 'dark']) {
  const konteks = await peramban.newContext({ viewport: { width: 1280, height: 900 } });
  await konteks.addCookies([{ name: 'vk-tema', value: tema, url: BASE }]);
  const halaman = await konteks.newPage();
  await halaman.goto(`${BASE}/`);
  const token = await halaman.evaluate(() => {
    const s = getComputedStyle(document.documentElement);
    return {
      inv: s.getPropertyValue('--inv').trim(),
      invmute: s.getPropertyValue('--invmute').trim(),
      inva: s.getPropertyValue('--inva').trim(),
    };
  });
  hasil.kontras[tema] = {
    ...token,
    invmuteDiAtasInv: kontras(token.invmute, token.inv),
    invaDiAtasInv: kontras(token.inva, token.inv),
  };
  await konteks.close();
}

await peramban.close();
mkdirSync('verifikasi', { recursive: true });
writeFileSync('verifikasi/hasil.json', `${JSON.stringify(hasil, null, 2)}\n`);

console.log('Lebar | side | menu | logo | dock | overflow | font min');
for (const lebar of LEBAR) {
  const v = hasil.viewport[lebar];
  console.log(
    `${lebar} | ${v.sideDesktop?.display ?? '-'} ${v.sideDesktop?.lebar ?? '-'}px | ${v.topbarMenu?.display ?? '-'} ${v.topbarMenu?.lebar ?? '-'}x${v.topbarMenu?.tinggi ?? '-'} | ${v.topbarLogo?.display ?? '-'} | ${v.dock?.display ?? '-'} ${v.dock?.tinggi ?? '-'}px | ${v.overflowHorizontal}px | ${v.fontTerkecilPx}px (${v.fontTerkecilEl})`,
  );
}
console.log('rail1280:', JSON.stringify(hasil.rail1280));
console.log('target390:', JSON.stringify(hasil.targetSentuh390));
console.log('kontras:', JSON.stringify(hasil.kontras));
