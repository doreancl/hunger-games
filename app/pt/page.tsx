import type { Metadata } from 'next';
import { LocalizedHome } from '@/app/_home/localized-home';
import { buildLocalizedHomeMetadata } from '@/lib/i18n/seo';

export const metadata: Metadata = buildLocalizedHomeMetadata('pt');

type HomeProps = {
  searchParams: Promise<{
    prefill?: string;
  }>;
};

export default async function HomePT({ searchParams }: HomeProps) {
  const { prefill = null } = await searchParams;

  return <LocalizedHome locale="pt" prefillMatchId={prefill} />;
}
