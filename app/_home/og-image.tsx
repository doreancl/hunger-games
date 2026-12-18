import { ImageResponse } from 'next/og';
import type { Locale } from '@/lib/i18n/config';
import { HOME_SEO } from '@/lib/i18n/seo';

export const OG_IMAGE_SIZE = { width: 1200, height: 630 };

/** Share image for a localized home page, built from that language's SEO copy. */
export function renderHomeOgImage(locale: Locale) {
  const copy = HOME_SEO[locale];
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '80px',
          background: '#0c0e14',
          color: '#f5f5f5'
        }}
      >
        <div style={{ fontSize: 34, color: '#f59e0b', letterSpacing: 4 }}>{copy.ogTagline}</div>
        <div style={{ fontSize: 84, fontWeight: 800, lineHeight: 1.05, marginTop: 24 }}>{copy.ogHeading}</div>
        <div style={{ fontSize: 34, color: '#a1a1aa', marginTop: 32 }}>{copy.description}</div>
      </div>
    ),
    OG_IMAGE_SIZE
  );
}
