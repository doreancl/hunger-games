import type { Metadata } from 'next';
import { LocalizedHome } from '@/app/_home/localized-home';
import { buildLocalizedHomeMetadata } from '@/lib/i18n/seo';

export const metadata: Metadata = buildLocalizedHomeMetadata('es');

type HomeProps = {
  searchParams: Promise<{
    prefill?: string;
  }>;
};

export default async function Home({ searchParams }: HomeProps) {
  const { prefill = null } = await searchParams;

  return <LocalizedHome locale="es" prefillMatchId={prefill} />;
}
