/** Breathing room between a revealed control and the edge of the visible area. */
const REVEAL_MARGIN_PX = 8;

/** Smaller gaps are the browser's own toolbars showing or hiding, not a keyboard. */
const MIN_KEYBOARD_PX = 100;

/** Height the on-screen keyboard covers at the bottom of the layout viewport, or 0 when closed. */
export function keyboardInset(
  layoutHeight: number,
  viewport: { offsetTop: number; height: number; scale: number }
): number {
  // Pinch zoom also shrinks the visual viewport.
  if (viewport.scale > 1.01 || layoutHeight - viewport.height < MIN_KEYBOARD_PX) {
    return 0;
  }
  return Math.max(0, Math.round(layoutHeight - viewport.height - viewport.offsetTop));
}

/**
 * How far to scroll so a control sits in the middle of the area the keyboard leaves visible,
 * or 0 when it is already fully visible. Both arguments are relative to the layout viewport.
 */
export function scrollDeltaToReveal(
  control: { top: number; bottom: number },
  visibleArea: { offsetTop: number; height: number }
): number {
  const visibleBottom = visibleArea.offsetTop + visibleArea.height;
  if (
    control.top >= visibleArea.offsetTop + REVEAL_MARGIN_PX &&
    control.bottom <= visibleBottom - REVEAL_MARGIN_PX
  ) {
    return 0;
  }
  return (control.top + control.bottom) / 2 - (visibleArea.offsetTop + visibleArea.height / 2);
}
