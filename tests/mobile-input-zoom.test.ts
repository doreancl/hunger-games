import { describe, expect, it } from 'vitest';
import {
  MOBILE_INPUT_ZOOM_FIX_FLAG,
  mobileInputZoomFixOverride,
  scrollDeltaToReveal
} from '@/lib/mobile-input-zoom';

describe('mobile input zoom fix', () => {
  it('uses its own PostHog flag', () => {
    expect(MOBILE_INPUT_ZOOM_FIX_FLAG).toBe('hg-mobile-input-zoom-fix');
  });

  it('lets the URL force the fix on or off', () => {
    expect(mobileInputZoomFixOverride('?hg-mobile-input-zoom-fix=on')).toBe(true);
    expect(mobileInputZoomFixOverride('?a=1&hg-mobile-input-zoom-fix=off')).toBe(false);
  });

  it('defers to the flag without a valid override', () => {
    expect(mobileInputZoomFixOverride('')).toBeNull();
    expect(mobileInputZoomFixOverride('?hg-mobile-input-zoom-fix=maybe')).toBeNull();
  });

  it('scrolls a field hidden by the keyboard to the middle of the visible area', () => {
    const visibleArea = { offsetTop: 0, height: 400 };
    expect(scrollDeltaToReveal({ top: 500, bottom: 540 }, visibleArea)).toBe(320);
    expect(scrollDeltaToReveal({ top: -60, bottom: -20 }, visibleArea)).toBe(-240);
    expect(scrollDeltaToReveal({ top: 500, bottom: 540 }, { offsetTop: 200, height: 400 })).toBe(0);
  });

  it('does not scroll when the field is already visible', () => {
    expect(scrollDeltaToReveal({ top: 100, bottom: 140 }, { offsetTop: 0, height: 400 })).toBe(0);
  });
});
