'use client';

import { useEffect } from 'react';
import {
  MOBILE_INPUT_ZOOM_FIX_ATTRIBUTE,
  MOBILE_INPUT_ZOOM_FIX_FLAG,
  mobileInputZoomFixOverride
} from '@/lib/mobile-input-zoom';
import { isFeatureFlagEnabled } from '@/lib/posthog-client';

/** Turns the mobile input zoom fix on for the whole site when its feature flag is on. */
export function MobileInputZoomFix() {
  useEffect(() => {
    let isCancelled = false;
    const override = mobileInputZoomFixOverride(window.location.search);
    const resolved =
      override === null ? isFeatureFlagEnabled(MOBILE_INPUT_ZOOM_FIX_FLAG) : Promise.resolve(override);

    void resolved.then((isEnabled) => {
      if (!isCancelled) {
        document.documentElement.toggleAttribute(MOBILE_INPUT_ZOOM_FIX_ATTRIBUTE, isEnabled);
      }
    });

    return () => {
      isCancelled = true;
    };
  }, []);

  return null;
}
