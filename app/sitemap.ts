import type { MetadataRoute } from 'next';
import { LOCALES, localeHomePath } from '@/lib/i18n/config';
import { homeLanguageAlternates } from '@/lib/i18n/seo';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://hunger-games.sebecode.com';

function absolute(path: string): string {
  return path === '/' ? siteUrl : `${siteUrl}${path}`;
}

export default function sitemap(): MetadataRoute.Sitemap {
  const languages = Object.fromEntries(
    Object.entries(homeLanguageAlternates()).map(([hreflang, path]) => [hreflang, absolute(path)])
  );

  return LOCALES.map((locale) => ({
    url: absolute(localeHomePath(locale)),
    changeFrequency: 'weekly',
    priority: locale === 'es' ? 1 : 0.9,
    alternates: { languages }
  }));
}
