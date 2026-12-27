import { SITE_LANGUAGE_PROPERTY, currentSiteLanguage } from '@/lib/i18n/analytics-locale';

type PostHog = typeof import('posthog-js').default;

const posthogKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;

let posthogPromise: Promise<PostHog> | undefined;

export function loadPostHog(): Promise<PostHog | null> {
  if (!posthogKey) {
    return Promise.resolve(null);
  }

  posthogPromise ??= import('posthog-js').then(({ default: posthog }) => {
    posthog.init(posthogKey, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST ?? 'https://us.i.posthog.com',
      autocapture: {
        dom_event_allowlist: ['click', 'change', 'submit'],
        element_allowlist: ['a', 'button', 'form', 'input', 'select', 'textarea'],
        capture_copied_text: false
      },
      capture_pageleave: true,
      capture_pageview: true,
      capture_performance: true,
      session_recording: {
        maskAllInputs: true,
        maskTextSelector: '[data-private]'
      },
      defaults: '2026-01-30',
      // Tag every event (pageviews and autocapture included) with the site language in use.
      // Resolved at send time so language switches are reflected immediately.
      before_send: (event) => {
        if (event) {
          event.properties = { ...event.properties, [SITE_LANGUAGE_PROPERTY]: currentSiteLanguage() };
        }
        return event;
      }
    });

    return posthog;
  });

  return posthogPromise;
}

/**
 * Resolves the value of `flagKey` once flags have loaded, or undefined when PostHog is off
 * or flags do not arrive in time. `shouldRead` is checked when flags arrive.
 */
function readFeatureFlag(
  flagKey: string,
  shouldRead: () => boolean,
  timeoutMs: number
): Promise<string | boolean | undefined> {
  return loadPostHog().then(
    (posthog) =>
      new Promise<string | boolean | undefined>((resolve) => {
        if (!posthog) {
          resolve(undefined);
          return;
        }

        let settled = false;
        const timeoutId = window.setTimeout(() => {
          settled = true;
          resolve(undefined);
        }, timeoutMs);

        posthog.onFeatureFlags(() => {
          if (settled) {
            return;
          }
          settled = true;
          window.clearTimeout(timeoutId);
          resolve(shouldRead() ? posthog.getFeatureFlag(flagKey) : undefined);
        });
      })
  );
}

/**
 * Resolves the experiment variant for `flagKey` once flags have loaded, or null when
 * PostHog is off or flags do not arrive in time. Reading the flag sends the exposure,
 * so call it only where the person sees the change. `shouldRead` is checked when flags
 * arrive: return false to skip the read (and the exposure) if the moment has passed.
 */
export function getExperimentVariant(
  flagKey: string,
  shouldRead: () => boolean = () => true,
  timeoutMs = 3000
): Promise<string | null> {
  return readFeatureFlag(flagKey, shouldRead, timeoutMs).then((value) =>
    typeof value === 'string' ? value : null
  );
}

/** Whether the on/off flag `flagKey` is on. False when PostHog is off or flags do not arrive in time. */
export function isFeatureFlagEnabled(flagKey: string, timeoutMs = 3000): Promise<boolean> {
  return readFeatureFlag(flagKey, () => true, timeoutMs).then((value) => value === true);
}
