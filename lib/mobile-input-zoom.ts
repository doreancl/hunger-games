/** PostHog feature flag: 16px form controls on touch devices, so iOS does not zoom in on focus. */
export const MOBILE_INPUT_ZOOM_FIX_FLAG = 'hg-mobile-input-zoom-fix';

/** Set on `<html>` while the fix is on; `app/theme.css` holds the styles. */
export const MOBILE_INPUT_ZOOM_FIX_ATTRIBUTE = 'data-mobile-input-zoom-fix';

/**
 * Manual override for trying the fix on a real phone, whatever the flag says:
 * `?hg-mobile-input-zoom-fix=on` or `=off`. Any other value defers to the flag (null).
 */
export function mobileInputZoomFixOverride(search: string): boolean | null {
  const value = new URLSearchParams(search).get(MOBILE_INPUT_ZOOM_FIX_FLAG);
  if (value === 'on') {
    return true;
  }
  if (value === 'off') {
    return false;
  }
  return null;
}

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
