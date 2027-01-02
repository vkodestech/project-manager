'use client';

import { useEffect, type RefObject } from 'react';

/**
 * Close the panel when the user presses Escape or clicks outside the element
 * (including the trigger button inside `ref`). Only active when `active` is true.
 * When `trigger` is provided, focus returns to the trigger element on Escape.
 */
export function useDismiss(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
  close: () => void,
  trigger?: RefObject<HTMLElement | null>,
  secondaryRef?: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    if (!active) return;

    function onPointerDown(event: PointerEvent) {
      if (!(event.target instanceof Node)) return;
      const insidePrimary = ref.current?.contains(event.target) ?? false;
      const insideSecondary = secondaryRef?.current?.contains(event.target) ?? false;
      if (!insidePrimary && !insideSecondary) close();
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation();
        close();
        trigger?.current?.focus();
      }
    }

    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [ref, secondaryRef, active, close, trigger]);
}
