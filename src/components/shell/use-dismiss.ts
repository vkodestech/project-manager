'use client';

import { useEffect, type RefObject } from 'react';

/**
 * Tutup panel saat pengguna menekan Escape atau mengeklik di luar elemen
 * (termasuk tombol pemicu di dalam `ref`). Hanya aktif ketika `aktif` true.
 * Bila `pemicu` diberikan, fokus dikembalikan ke elemen pemicu saat Escape.
 */
export function useDismiss(
  ref: RefObject<HTMLElement | null>,
  aktif: boolean,
  tutup: () => void,
  pemicu?: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    if (!aktif) return;

    function onPointerDown(event: PointerEvent) {
      const el = ref.current;
      if (!el) return;
      if (event.target instanceof Node && !el.contains(event.target)) tutup();
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation();
        tutup();
        pemicu?.current?.focus();
      }
    }

    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [ref, aktif, tutup, pemicu]);
}
