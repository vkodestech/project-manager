/**
 * Validasi tujuan pengalihan setelah masuk/daftar.
 * Hanya path internal (diawali satu `/`) yang diizinkan agar parameter `next`
 * tidak bisa dipakai untuk open redirect. Halaman masuk/daftar ditolak agar
 * tidak terjadi loop.
 */
export function safeNextPath(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return null;
  if (/[\u0000-\u001f\u007f]/.test(value)) return null;
  try {
    const base = 'http://localhost';
    const url = new URL(value, base);
    if (url.origin !== base) return null;
    if (url.pathname === '/masuk' || url.pathname === '/daftar') return null;
    if (url.pathname.startsWith('/api/')) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

/** Ambil satu nilai string dari searchParams Next.js (bisa string atau string[]). */
export function firstParam(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return typeof value === 'string' ? value : null;
}
