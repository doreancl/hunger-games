'use client';

import { useEffect } from 'react';
import {
  MOBILE_INPUT_ZOOM_FIX_ATTRIBUTE,
  MOBILE_INPUT_ZOOM_FIX_FLAG,
  mobileInputZoomFixOverride,
  scrollDeltaToReveal
} from '@/lib/mobile-input-zoom';
import { isFeatureFlagEnabled } from '@/lib/posthog-client';

/** The keyboard finishes opening within this time; later resizes are the person's own scrolling. */
const KEYBOARD_OPENING_MS = 1000;

/**
 * Keeps the focused text field above the on-screen keyboard. The keyboard only shrinks the
 * visual viewport, so a field focused from code (roster "Añadir") can end up behind it.
 */
function keepFocusedFieldVisible(): () => void {
  const viewport = window.visualViewport;
  if (!viewport || !window.matchMedia('(pointer: coarse)').matches) {
    return () => {};
  }

  let focusedAt = -Infinity;

  const reveal = () => {
    const field = document.activeElement;
    const isTextField =
      field instanceof HTMLTextAreaElement ||
      (field instanceof HTMLInputElement && field.type !== 'checkbox');
    // Leave the page alone while the person has it pinch-zoomed.
    if (!isTextField || viewport.scale > 1.01) {
      return;
    }
    const delta = scrollDeltaToReveal(field.getBoundingClientRect(), viewport);
    if (delta !== 0) {
      window.scrollBy({ top: delta });
    }
  };
  const onFocusIn = () => {
    focusedAt = performance.now();
    // Covers moving to another field while the keyboard is already open (no resize then).
    requestAnimationFrame(reveal);
  };
  const onResize = () => {
    if (performance.now() - focusedAt < KEYBOARD_OPENING_MS) {
      reveal();
    }
  };

  document.addEventListener('focusin', onFocusIn);
  viewport.addEventListener('resize', onResize);
  return () => {
    document.removeEventListener('focusin', onFocusIn);
    viewport.removeEventListener('resize', onResize);
  };
}

/** Closes the keyboard when the person taps outside the field, which iOS does not always do. */
function closeKeyboardOnOutsideTap(): () => void {
  const onClick = (event: MouseEvent) => {
    const isControl =
      event.target instanceof Element &&
      event.target.closest('input, textarea, select, button, a, label') !== null;
    const field = document.activeElement;
    if (!isControl && (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) {
      field.blur();
    }
  };

  document.addEventListener('click', onClick);
  return () => document.removeEventListener('click', onClick);
}

/** Turns the mobile input focus fixes on for the whole site when their feature flag is on. */
export function MobileInputZoomFix() {
  useEffect(() => {
    let isCancelled = false;
    let cleanups: Array<() => void> = [];
    const override = mobileInputZoomFixOverride(window.location.search);
    const resolved =
      override === null ? isFeatureFlagEnabled(MOBILE_INPUT_ZOOM_FIX_FLAG) : Promise.resolve(override);

    void resolved.then((isEnabled) => {
      if (isCancelled) {
        return;
      }
      document.documentElement.toggleAttribute(MOBILE_INPUT_ZOOM_FIX_ATTRIBUTE, isEnabled);
      if (isEnabled) {
        cleanups = [keepFocusedFieldVisible(), closeKeyboardOnOutsideTap()];
      }
    });

    return () => {
      isCancelled = true;
      cleanups.forEach((cleanup) => cleanup());
    };
  }, []);

  return null;
}
