export const LOCALES = ['es', 'en', 'pt'] as const;
export type Locale = (typeof LOCALES)[number];

/** Locale served at `/` (no prefix). */
export const ROOT_LOCALE: Locale = 'es';
/** Locale shown when the browser asks only for languages we don't support. */
export const FALLBACK_LOCALE: Locale = 'en';

/** Remembers the visitor's language (manual choice or last landing visited). */
export const LOCALE_COOKIE = 'hg_locale';
/** Short-lived cookie the middleware sets so the client can report an unsupported language. */
export const UNSUPPORTED_LANGUAGE_COOKIE = 'hg_unsupported_lang';
export const LOCALE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export const LOCALE_LABEL: Record<Locale, string> = {
  es: 'Español',
  en: 'English',
  pt: 'Português'
};

export const HREFLANG: Record<Locale, string> = {
  es: 'es',
  en: 'en',
  pt: 'pt-BR'
};

export const OG_LOCALE: Record<Locale, string> = {
  es: 'es_CL',
  en: 'en_US',
  pt: 'pt_BR'
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

export function localeHomePath(locale: Locale): string {
  return locale === ROOT_LOCALE ? '/' : `/${locale}`;
}

/** Locale implied by a URL path, or null for paths that are not localized (e.g. /sessions). */
export function localeFromPathname(pathname: string | null | undefined): Locale | null {
  if (!pathname || pathname === '/') {
    return pathname === '/' ? ROOT_LOCALE : null;
  }
  const first = pathname.split('/')[1];
  return isLocale(first) && first !== ROOT_LOCALE ? first : null;
}

type LanguageRange = { tag: string; q: number };

function parseAcceptLanguage(header: string): LanguageRange[] {
  return header
    .split(',')
    .map((part, index) => {
      const [rawTag, ...params] = part.trim().split(';');
      const qParam = params.find((param) => param.trim().startsWith('q='));
      const q = qParam ? Number.parseFloat(qParam.trim().slice(2)) : 1;
      return { tag: rawTag.trim().toLowerCase(), q: Number.isFinite(q) ? q : 0, index };
    })
    .filter((range) => range.tag !== '' && range.tag !== '*' && range.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index)
    .map(({ tag, q }) => ({ tag, q }));
}

export type LanguageDetection =
  | { kind: 'none' }
  | { kind: 'supported'; locale: Locale }
  | { kind: 'unsupported'; locale: Locale; language: string };

/**
 * Picks the best supported locale from an Accept-Language header.
 * - No header / only wildcards: `none` (caller keeps the root locale).
 * - Any supported language listed: the highest-ranked one.
 * - Only unsupported languages: the fallback locale, plus the primary language for reporting.
 */
export function detectLocaleFromAcceptLanguage(header: string | null | undefined): LanguageDetection {
  if (!header) {
    return { kind: 'none' };
  }
  const ranges = parseAcceptLanguage(header);
  if (ranges.length === 0) {
    return { kind: 'none' };
  }
  for (const range of ranges) {
    const base = range.tag.split('-')[0];
    if (isLocale(base)) {
      return { kind: 'supported', locale: base };
    }
  }
  return { kind: 'unsupported', locale: FALLBACK_LOCALE, language: ranges[0].tag.slice(0, 35) };
}

const BOT_USER_AGENT =
  /bot|crawl|spider|slurp|mediapartners|facebookexternalhit|embedly|quora link preview|outbrain|pinterest|vkshare|w3c_validator|whatsapp|telegram|discord|preview|lighthouse|pagespeed|headless|chrome-lighthouse|google-inspectiontool|bingpreview|yandex|baidu|duckduck|petal|semrush|ahrefs|mj12|dotbot/i;

export function isBotUserAgent(userAgent: string | null | undefined): boolean {
  return !userAgent || BOT_USER_AGENT.test(userAgent);
}
