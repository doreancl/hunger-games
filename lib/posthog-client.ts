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
