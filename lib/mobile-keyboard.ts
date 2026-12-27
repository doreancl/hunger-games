/** Breathing room between a revealed control and the edge of the visible area. */
const REVEAL_MARGIN_PX = 8;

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
