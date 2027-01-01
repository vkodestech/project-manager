/** Utilitas tampilan kecil (tanpa I/O). */

export function kelas(...bagian: Array<string | false | null | undefined>): string {
  return bagian.filter(Boolean).join(' ');
}

export function initials(nama: string): string {
  const bersih = nama.replace(/[^A-Za-zÀ-ÿ\s]/g, '');
  const kata = bersih.split(/\s+/).filter(Boolean);
  if (kata.length === 0) return '?';
  return kata
    .slice(0, 2)
    .map((k) => k[0]?.toUpperCase() ?? '')
    .join('');
}
