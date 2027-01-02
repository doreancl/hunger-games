'use client';

import { useEffect, useState } from 'react';
import { keyboardInset, scrollDeltaToReveal } from '@/lib/mobile-keyboard';

/** The keyboard finishes opening within this time; later resizes are the person's own scrolling. */
const KEYBOARD_OPENING_MS = 1000;

/**
 * Keeps the focused text field above the on-screen keyboard. The keyboard only shrinks the
 * visual viewport, so a field focused from code (roster "Añadir") can end up behind it.
 */
function keepFocusedFieldVisible(): () => void {
  const viewport = window.visualViewport;
  if (!viewport) {
    return () => {};
  }

  let focusedAt = -Infinity;

  const reveal = () => {
    const field = document.activeElement;
    const isTextField =
      field instanceof HTMLTextAreaElement ||
      (field instanceof HTMLInputElement && field.type !== 'checkbox');
    // Leave the page alone while the person has it pinch-zoomed.
    // A docked field moves with the keyboard by itself (see useKeyboardInset).
    if (!isTextField || viewport.scale > 1.01 || field.closest('[data-keyboard-dock]')) {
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
  const isControl = (target: EventTarget | null) =>
    target instanceof Element &&
    target.closest('input, textarea, select, button, a, label') !== null;
  let pressStartedOnControl = false;

  const onMouseDown = (event: MouseEvent) => {
    pressStartedOnControl = isControl(event.target);
  };
  const onClick = (event: MouseEvent) => {
    const field = document.activeElement;
    // Focusing a roster name reveals "Listo" and narrows the field mid-tap, so the click can land
    // on the row around it: where the press started also counts.
    if (
      !pressStartedOnControl &&
      !isControl(event.target) &&
      (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)
    ) {
      field.blur();
    }
  };

  document.addEventListener('mousedown', onMouseDown);
  document.addEventListener('click', onClick);
  return () => {
    document.removeEventListener('mousedown', onMouseDown);
    document.removeEventListener('click', onClick);
  };
}

/** Keyboard height, for elements fixed to the bottom that must stay above it. */
export function useKeyboardInset(): number {
  const [inset, setInset] = useState(0);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport || !window.matchMedia('(pointer: coarse)').matches) {
      return;
    }
    const update = () => setInset(keyboardInset(window.innerHeight, viewport));
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);

  return inset;
}

/** Site-wide behavior for typing with an on-screen keyboard, on touch devices only. Renders nothing. */
export function MobileKeyboard() {
  useEffect(() => {
    if (!window.matchMedia('(pointer: coarse)').matches) {
      return;
    }
    const cleanups = [keepFocusedFieldVisible(), closeKeyboardOnOutsideTap()];
    return () => cleanups.forEach((cleanup) => cleanup());
  }, []);

  return null;
}
