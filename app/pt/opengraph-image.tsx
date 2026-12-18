import { OG_IMAGE_SIZE, renderHomeOgImage } from '@/app/_home/og-image';
import { HOME_SEO } from '@/lib/i18n/seo';

export const alt = HOME_SEO.pt.title;
export const size = OG_IMAGE_SIZE;
export const contentType = 'image/png';

export default function OpengraphImage() {
  return renderHomeOgImage('pt');
}
