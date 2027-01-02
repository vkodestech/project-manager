'use client';

import { useEffect, type RefObject } from 'react';

/** Menutup popover saat klik di luar atau menekan Escape. */
export function useDismiss(ref: RefObject<HTMLElement | null>, aktif: boolean, tutup: () => void) {
  useEffect(() => {
    if (!aktif) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) tutup();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') tutup();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [aktif, ref, tutup]);
}
