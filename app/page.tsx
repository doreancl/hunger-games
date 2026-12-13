import type { Metadata } from 'next';
import { LocalizedHome } from '@/app/_home/localized-home';
import { homeLanguageAlternates } from '@/lib/i18n/seo';

export const metadata: Metadata = {
  alternates: {
    canonical: '/',
    languages: homeLanguageAlternates()
  }
};

type HomeProps = {
  searchParams: Promise<{
    prefill?: string;
  }>;
};

export default async function Home({ searchParams }: HomeProps) {
  const { prefill = null } = await searchParams;

  return <LocalizedHome locale="es" prefillMatchId={prefill} />;
}
