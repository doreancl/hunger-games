import { describe, expect, it } from 'vitest';
import { MOBILE_INPUT_ZOOM_FIX_FLAG, mobileInputZoomFixOverride } from '@/lib/mobile-input-zoom';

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
});
