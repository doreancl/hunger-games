'use client';

import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { captureProductEvent } from '@/lib/product-analytics';
import {
  FALLBACK_LOCALE,
  HREFLANG,
  LOCALE_COOKIE,
  LOCALE_COOKIE_MAX_AGE_SECONDS,
  ROOT_LOCALE,
  UNSUPPORTED_LANGUAGE_COOKIE,
  isLocale,
  localeFromPathname,
  type Locale
} from './config';
import { getMessages, type Messages } from './messages';

const LocaleContext = createContext<Locale | null>(null);

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const match = document.cookie.split('; ').find((entry) => entry.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

export function readLocaleCookie(): Locale | null {
  const value = readCookie(LOCALE_COOKIE);
  return isLocale(value) ? value : null;
}

export function writeLocaleCookie(locale: Locale): void {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE_SECONDS}; samesite=lax`;
}

/**
 * Current UI locale: explicit provider, then the URL prefix, then the remembered cookie
 * (for non-localized routes such as /sessions), then the root locale.
 */
export function useLocale(): Locale {
  const fromContext = useContext(LocaleContext);
  const pathname = usePathname();
  const fromPath = localeFromPathname(pathname);
  const [fromCookie, setFromCookie] = useState<Locale | null>(null);

  useEffect(() => {
    if (!fromContext && !fromPath) {
      setFromCookie(readLocaleCookie());
    }
  }, [fromContext, fromPath]);

  return fromContext ?? fromPath ?? fromCookie ?? ROOT_LOCALE;
}

export function useMessages(): Messages {
  return getMessages(useLocale());
}

/**
 * Mounted on each localized landing page: remembers the language, fixes <html lang>
 * and reports browsers whose language we don't support (set by the middleware).
 */
export function LocaleSync({ locale }: { locale: Locale }) {
  useEffect(() => {
    writeLocaleCookie(locale);
    document.documentElement.lang = HREFLANG[locale];

    const unsupported = readCookie(UNSUPPORTED_LANGUAGE_COOKIE);
    if (unsupported) {
      document.cookie = `${UNSUPPORTED_LANGUAGE_COOKIE}=; path=/; max-age=0; samesite=lax`;
      captureProductEvent('unsupported_language', {
        language: unsupported,
        fallback_locale: FALLBACK_LOCALE,
        shown_locale: locale
      });
    }
  }, [locale]);

  return null;
}
