import { LOCALE_COOKIE, ROOT_LOCALE, isLocale, localeFromPathname, type Locale } from './config';

/** Property name attached to every analytics event with the site language the visitor sees. */
export const SITE_LANGUAGE_PROPERTY = 'site_language';

/**
 * Language the visitor is using on the site: the URL prefix on localized pages,
 * otherwise the remembered cookie (non-localized routes such as /sessions), otherwise Spanish.
 */
export function resolveSiteLanguage(pathname: string, cookieHeader: string): Locale {
  const fromPath = localeFromPathname(pathname);
  if (fromPath) {
    return fromPath;
  }
  const cookie = cookieHeader
    .split(';')
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(`${LOCALE_COOKIE}=`));
  const value = cookie?.slice(LOCALE_COOKIE.length + 1);
  return isLocale(value) ? value : ROOT_LOCALE;
}

export function currentSiteLanguage(): Locale {
  if (typeof window === 'undefined') {
    return ROOT_LOCALE;
  }
  return resolveSiteLanguage(window.location.pathname, document.cookie);
}
