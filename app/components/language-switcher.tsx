'use client';

import { LanguageFlag } from '@/app/components/language-flags';
import { HREFLANG, LOCALES, LOCALE_LABEL, localeHomePath } from '@/lib/i18n/config';
import { useLocale, useMessages, writeLocaleCookie } from '@/lib/i18n/client';
import { captureProductEvent } from '@/lib/product-analytics';
import { cn } from '@/lib/utils';

/**
 * Plain links (crawlable) to each localized home; remembers the manual choice in a cookie.
 * Full page loads on purpose: a prefetched `/` could hold a stale language redirect.
 */
export function LanguageSwitcher() {
  const locale = useLocale();
  const t = useMessages();

  return (
    <nav
      aria-label={t.nav.language}
      className="flex flex-wrap items-center gap-1 text-[0.74rem] font-semibold text-muted-foreground"
      data-testid="language-switcher"
    >
      <span className="mr-1 uppercase tracking-[0.04em]">{t.nav.language}</span>
      {LOCALES.map((option) => (
        <a
          key={option}
          href={localeHomePath(option)}
          hrefLang={HREFLANG[option]}
          lang={option}
          aria-current={option === locale ? 'true' : undefined}
          onClick={() => {
            writeLocaleCookie(option);
            if (option !== locale) {
              captureProductEvent('language_switched', { from_locale: locale, to_locale: option });
            }
          }}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-2 py-1 no-underline outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
            option === locale && 'border border-primary/30 bg-primary/10 text-primary'
          )}
        >
          <LanguageFlag locale={option} className="shrink-0 rounded-[2px] ring-1 ring-border" />
          {LOCALE_LABEL[option]}
        </a>
      ))}
    </nav>
  );
}
