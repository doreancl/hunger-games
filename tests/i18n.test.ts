import { describe, expect, it, vi } from 'vitest';
import { currentSiteLanguage, resolveSiteLanguage } from '@/lib/i18n/analytics-locale';
import { NextRequest } from 'next/server';
import {
  LOCALES,
  LOCALE_COOKIE,
  UNSUPPORTED_LANGUAGE_COOKIE,
  detectLocaleFromAcceptLanguage,
  isBotUserAgent,
  isLocale,
  localeFromPathname,
  localeHomePath
} from '@/lib/i18n/config';
import { MESSAGES, getMessages } from '@/lib/i18n/messages';
import {
  HOME_FAQ_BY_LOCALE,
  buildFaqStructuredData,
  buildLocalizedHomeMetadata,
  homeLanguageAlternates
} from '@/lib/i18n/seo';
import sitemap from '@/app/sitemap';
import { relationToneKey } from '@/app/new/match-studio-logic';
import { dateLabel } from '@/lib/match-ux';
import { middleware } from '@/middleware';

const CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

function request(headers: Record<string, string>, path = '/') {
  return new NextRequest(`https://hunger-games.sebecode.com${path}`, { headers });
}

describe('locale config', () => {
  it('maps locales to home paths and back', () => {
    expect(localeHomePath('es')).toBe('/');
    expect(localeHomePath('en')).toBe('/en');
    expect(localeHomePath('pt')).toBe('/pt');
    expect(localeFromPathname('/')).toBe('es');
    expect(localeFromPathname('/en')).toBe('en');
    expect(localeFromPathname('/pt/anything')).toBe('pt');
    expect(localeFromPathname('/es')).toBeNull();
    expect(localeFromPathname('/sessions/abc')).toBeNull();
    expect(localeFromPathname(null)).toBeNull();
    expect(isLocale('fr')).toBe(false);
  });

  it('detects the best supported browser language', () => {
    expect(detectLocaleFromAcceptLanguage(null)).toEqual({ kind: 'none' });
    expect(detectLocaleFromAcceptLanguage('*')).toEqual({ kind: 'none' });
    expect(detectLocaleFromAcceptLanguage('es-CL,es;q=0.9,en;q=0.8')).toEqual({
      kind: 'supported',
      locale: 'es'
    });
    expect(detectLocaleFromAcceptLanguage('pt-BR,pt;q=0.9')).toEqual({ kind: 'supported', locale: 'pt' });
    expect(detectLocaleFromAcceptLanguage('fr-FR;q=0.9,en;q=0.5')).toEqual({
      kind: 'supported',
      locale: 'en'
    });
    expect(detectLocaleFromAcceptLanguage('en;q=0.2,es;q=0.8')).toEqual({ kind: 'supported', locale: 'es' });
    expect(detectLocaleFromAcceptLanguage('de-DE,de;q=0.9,fr;q=0.1;x=y,it;q=abc')).toEqual({
      kind: 'unsupported',
      locale: 'en',
      language: 'de-de'
    });
  });

  it('flags crawlers and empty user agents as bots', () => {
    expect(isBotUserAgent('Mozilla/5.0 (compatible; Googlebot/2.1)')).toBe(true);
    expect(isBotUserAgent('')).toBe(true);
    expect(isBotUserAgent(CHROME_UA)).toBe(false);
  });
});

describe('messages', () => {
  type Leaf = { path: string; value: unknown };
  function leaves(node: unknown, path = ''): Leaf[] {
    if (node && typeof node === 'object') {
      return Object.entries(node).flatMap(([key, value]) => leaves(value, path ? `${path}.${key}` : key));
    }
    return [{ path, value: node }];
  }

  it('has the same keys in every locale and every formatter returns text', () => {
    const esPaths = leaves(MESSAGES.es).map((leaf) => leaf.path);
    for (const locale of LOCALES) {
      const entries = leaves(getMessages(locale));
      expect(entries.map((leaf) => leaf.path)).toEqual(esPaths);
      for (const { value } of entries) {
        const text =
          typeof value === 'function' ? (value as (...args: unknown[]) => string)(3, 10) : value;
        expect(typeof text).toBe('string');
        expect((text as string).length).toBeGreaterThan(0);
      }
      expect(getMessages(locale).history.seed(null)).toMatch(/Seed: /);
    }
  });

  it('maps relation scores to translatable keys', () => {
    expect([4, 1, 0, -1, -4].map(relationToneKey)).toEqual([
      'strongAlliance',
      'stable',
      'neutral',
      'friction',
      'criticalRivalry'
    ]);
  });

  it('formats history dates in the requested locale', () => {
    expect(dateLabel('2026-12-13T12:00:00Z', 'en-US')).toMatch(/Dec/);
    expect(dateLabel('2026-12-13T12:00:00Z')).toMatch(/dic/);
  });
});

describe('localized SEO', () => {
  it('builds hreflang alternates for every locale plus x-default', () => {
    expect(homeLanguageAlternates()).toEqual({ es: '/', en: '/en', 'pt-BR': '/pt', 'x-default': '/' });
  });

  it('localizes metadata and FAQ structured data', () => {
    const en = buildLocalizedHomeMetadata('en');
    expect(en.title).toEqual({ absolute: expect.stringContaining('Hunger Games Simulator') });
    expect(en.alternates?.canonical).toBe('/en');
    const pt = buildLocalizedHomeMetadata('pt');
    expect(pt.title).toEqual({ absolute: expect.stringContaining('Jogos Vorazes') });
    for (const locale of LOCALES) {
      const data = buildFaqStructuredData(locale);
      expect(data.mainEntity).toHaveLength(HOME_FAQ_BY_LOCALE[locale].length);
    }
  });

  it('lists every language in the sitemap', () => {
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toEqual([
      'https://hunger-games.sebecode.com',
      'https://hunger-games.sebecode.com/en',
      'https://hunger-games.sebecode.com/pt'
    ]);
  });
});

describe('language middleware', () => {
  it('never redirects crawlers', () => {
    const response = middleware(
      request({ 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)', 'accept-language': 'en' })
    );
    expect(response.headers.get('location')).toBeNull();
  });

  it('keeps Spanish browsers on / and remembers the language', () => {
    const response = middleware(request({ 'user-agent': CHROME_UA, 'accept-language': 'es-CL,es;q=0.9' }));
    expect(response.headers.get('location')).toBeNull();
    expect(response.cookies.get(LOCALE_COOKIE)?.value).toBe('es');
  });

  it('redirects English and Portuguese browsers to their page', () => {
    const en = middleware(request({ 'user-agent': CHROME_UA, 'accept-language': 'en-US,en;q=0.9' }));
    expect(en.status).toBe(307);
    expect(new URL(en.headers.get('location') ?? '', 'https://x.test').pathname).toBe('/en');
    const pt = middleware(request({ 'user-agent': CHROME_UA, 'accept-language': 'pt-BR' }, '/?prefill=abc'));
    const location = new URL(pt.headers.get('location') ?? '', 'https://x.test');
    expect(location.pathname).toBe('/pt');
    expect(location.search).toBe('?prefill=abc');
  });

  it('sends unsupported languages to English and flags them for the metric', () => {
    const response = middleware(request({ 'user-agent': CHROME_UA, 'accept-language': 'de-DE,de;q=0.9' }));
    expect(new URL(response.headers.get('location') ?? '', 'https://x.test').pathname).toBe('/en');
    expect(response.cookies.get(UNSUPPORTED_LANGUAGE_COOKIE)?.value).toBe('de-de');
  });

  it('lets a remembered choice win over the browser language', () => {
    const keep = middleware(
      request({ 'user-agent': CHROME_UA, 'accept-language': 'en', cookie: `${LOCALE_COOKIE}=es` })
    );
    expect(keep.headers.get('location')).toBeNull();
    const go = middleware(
      request({ 'user-agent': CHROME_UA, 'accept-language': 'es', cookie: `${LOCALE_COOKIE}=pt` })
    );
    expect(new URL(go.headers.get('location') ?? '', 'https://x.test').pathname).toBe('/pt');
  });

  it('does nothing without an Accept-Language header', () => {
    const response = middleware(request({ 'user-agent': CHROME_UA }));
    expect(response.headers.get('location')).toBeNull();
    expect(response.cookies.get(LOCALE_COOKIE)).toBeUndefined();
  });
});

describe('site language analytics property', () => {
  it('resolves the language from the URL, then the cookie, then Spanish', () => {
    expect(resolveSiteLanguage('/en', '')).toBe('en');
    expect(resolveSiteLanguage('/pt', 'hg_locale=en')).toBe('pt');
    expect(resolveSiteLanguage('/', 'hg_locale=en')).toBe('es');
    expect(resolveSiteLanguage('/sessions/abc', 'other=1; hg_locale=pt')).toBe('pt');
    expect(resolveSiteLanguage('/sessions', 'hg_locale=fr')).toBe('es');
    expect(resolveSiteLanguage('/sessions', '')).toBe('es');
  });

  it('reads the current page in the browser and defaults on the server', () => {
    expect(currentSiteLanguage()).toBe('es');
    vi.stubGlobal('window', { location: { pathname: '/sessions' } });
    vi.stubGlobal('document', { cookie: 'hg_locale=en' });
    expect(currentSiteLanguage()).toBe('en');
    vi.unstubAllGlobals();
  });
});
