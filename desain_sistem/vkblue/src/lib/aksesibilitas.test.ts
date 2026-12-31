import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const AKAR = resolve(process.cwd(), 'src/app');
const FILE_CSS = ['globals.css', 'komponen.css', 'overlay.css', 'dasbor.css', 'halaman.css'];
const css = (nama: string) => readFileSync(resolve(AKAR, nama), 'utf8');

function luminans(hex: string) {
  const kanal = hex
    .replace('#', '')
    .match(/\w\w/g)!
    .map((x) => parseInt(x, 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * kanal[0] + 0.7152 * kanal[1] + 0.0722 * kanal[2];
}

function kontras(a: string, b: string) {
  const l1 = luminans(a);
  const l2 = luminans(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe('CSS aksesibilitas', () => {
  it('tidak ada deklarasi font-size di bawah 12px', () => {
    const pelanggaran: string[] = [];
    for (const nama of FILE_CSS) {
      for (const [i, baris] of css(nama).split('\n').entries()) {
        for (const m of baris.matchAll(/font-size:\s*([0-9]*\.?[0-9]+)px/g)) {
          if (parseFloat(m[1]) < 12) pelanggaran.push(`${nama}:${i + 1} ${m[0]}`);
        }
      }
    }
    expect(pelanggaran).toEqual([]);
  });

  it('token gelap --invmute dan --inva kontras minimal 4.5:1 di atas --inv', () => {
    const gelap = css('globals.css').match(/\[data-theme='dark'\]\s*\{([\s\S]*?)\n\}/)?.[1] ?? '';
    const ambil = (nama: string) => gelap.match(new RegExp(`${nama}:\\s*(#[0-9a-fA-F]{6})`))?.[1];
    const inv = ambil('--inv');
    const invmute = ambil('--invmute');
    const inva = ambil('--inva');
    expect(inv).toBeTruthy();
    expect(invmute).toBeTruthy();
    expect(inva).toBeTruthy();
    expect(kontras(invmute!, inv!)).toBeGreaterThanOrEqual(4.5);
    expect(kontras(inva!, inv!)).toBeGreaterThanOrEqual(4.5);
  });

  it('memuat aturan rail desktop, target sentuh ponsel, dan kurangi gerak global', () => {
    const overlay = css('overlay.css');
    expect(overlay).toContain('@media (min-width: 961px)');
    expect(overlay).toContain("html[data-side='ciut']");
    expect(overlay).toContain("html[data-gerak='kurang']");
    for (const selektor of [
      '.paginasi-tombol',
      '.seg button',
      '.tombol-kecil',
      '.ikon-btn.kecil',
      '.cip',
      '.kalender-sel',
      '.menu-item',
      '.ruang-opsi',
      '.pengaturan-tab',
      '.toast-tutup',
      '.topbar-menu',
    ]) {
      expect(overlay).toContain(selektor);
    }
  });
});
