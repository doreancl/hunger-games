import { MatchStudioPage } from '@/app/new/match-studio-page';
import { LocaleProvider, LocaleSync } from '@/lib/i18n/client';
import type { Locale } from '@/lib/i18n/config';
import { buildFaqStructuredData } from '@/lib/i18n/seo';

type LocalizedHomeProps = {
  locale: Locale;
  prefillMatchId?: string | null;
};

export function LocalizedHome({ locale, prefillMatchId = null }: LocalizedHomeProps) {
  return (
    <LocaleProvider locale={locale}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(buildFaqStructuredData(locale)) }}
      />
      <LocaleSync locale={locale} />
      <MatchStudioPage prefillMatchId={prefillMatchId} />
    </LocaleProvider>
  );
}
