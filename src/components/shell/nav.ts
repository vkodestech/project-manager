import type { NamaIkon } from './icons';

export interface ItemNav {
  readonly href: string;
  readonly label: string;
  readonly ikon: NamaIkon;
}

/** Navigasi utama (rail kiri & drawer ponsel). */
export const NAV_UTAMA: readonly ItemNav[] = [
  { href: '/proyek', label: 'Proyek', ikon: 'proyek' },
  { href: '/board', label: 'Board', ikon: 'papan' },
  { href: '/anggota', label: 'Anggota', ikon: 'users' },
];

/** Item dock bawah (khusus ≤760px): Menu membuka drawer, bukan tautan. */
export const DOCK_UTAMA: readonly ItemNav[] = [
  { href: '/proyek', label: 'Proyek', ikon: 'proyek' },
  { href: '/board', label: 'Board', ikon: 'papan' },
  { href: '/anggota', label: 'Anggota', ikon: 'users' },
];

/** Apakah `href` cocok dengan pathname (tepat atau prefiks segmen). */
export function cocokRute(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Item aktif = prefiks terpanjang yang cocok, sehingga /proyek/abc
 * menyorot "Proyek" dan bukan menu lain. Mengembalikan null bila tidak ada.
 */
export function aktifDi<T extends { readonly href: string }>(
  pathname: string,
  items: readonly T[],
): T | null {
  let terbaik: T | null = null;
  for (const item of items) {
    if (!cocokRute(pathname, item.href)) continue;
    if (!terbaik || item.href.length > terbaik.href.length) terbaik = item;
  }
  return terbaik;
}
