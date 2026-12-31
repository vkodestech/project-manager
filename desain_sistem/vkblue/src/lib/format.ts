export function initials(nama: string) {
  return nama
    .replace(/[^A-Za-zÀ-ÿ\s]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((k) => k[0]?.toUpperCase() ?? '')
    .join('');
}

export function toneFor(seed: string) {
  let n = 0;
  for (let i = 0; i < seed.length; i++) n = (n * 31 + seed.charCodeAt(i)) >>> 0;
  return n % 6;
}

export function rupiah(n: number, denganTanda = false) {
  const tanda = n < 0 ? '−' : denganTanda && n > 0 ? '+' : '';
  return `${tanda}Rp${Math.abs(Math.round(n)).toLocaleString('id-ID')}`;
}

export function rupiahRingkas(n: number) {
  const abs = Math.abs(n);
  const tanda = n < 0 ? '−' : '';
  if (abs >= 1_000_000_000) return `${tanda}Rp${(abs / 1_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} M`;
  if (abs >= 1_000_000) return `${tanda}Rp${(abs / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
  return rupiah(n);
}

export function angka(n: number, desimal = 0) {
  return n.toLocaleString('id-ID', { maximumFractionDigits: desimal, minimumFractionDigits: desimal });
}

export function persen(n: number, desimal = 1) {
  return `${n.toLocaleString('id-ID', { maximumFractionDigits: desimal, minimumFractionDigits: desimal })}%`;
}

export function tanggal(iso: string, gaya: 'pendek' | 'panjang' = 'pendek') {
  const d = new Date(`${iso}T00:00:00`);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: gaya === 'panjang' ? 'long' : 'short',
    year: 'numeric',
  }).format(d);
}

export function jamDesimal(menit: number) {
  const j = Math.floor(menit / 60);
  const m = menit % 60;
  return `${j}j ${String(m).padStart(2, '0')}m`;
}

export function kelas(...nilai: Array<string | false | null | undefined>) {
  return nilai.filter(Boolean).join(' ');
}

/**
 * Netralkan sel CSV dari formula injection.
 * Sel teks yang diawali `=`, `+`, `-`, `@`, tab, CR, atau LF diberi awalan apostrof
 * agar tidak dieksekusi spreadsheet. Nilai numerik asli (termasuk negatif) dibiarkan
 * sebagai angka, lalu semua sel diberi kutip ganda dengan escape yang benar.
 */
const AWALAN_FORMULA = /^[\s]*[=+\-@\t\r\n]/;

export function selCsv(v: string | number): string {
  let teks = typeof v === 'number' ? (Number.isFinite(v) ? String(v) : '') : v;
  if (typeof v === 'string' && AWALAN_FORMULA.test(teks)) teks = `'${teks}`;
  return `"${teks.replace(/"/g, '""')}"`;
}

export function buatCsv(header: string[], baris: Array<Array<string | number>>) {
  return [header.map(selCsv).join(','), ...baris.map((b) => b.map(selCsv).join(','))].join('\r\n');
}

export function unduhCsv(namaBerkas: string, header: string[], baris: Array<Array<string | number>>) {
  const isi = buatCsv(header, baris);
  const blob = new Blob([`\uFEFF${isi}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = namaBerkas;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
