import type { Locale } from '@/lib/i18n/config';

/**
 * Inline SVG flags (emoji flags don't render on Windows). Simplified, decorative only.
 * es → Spain, en → United States, pt → Brazil.
 */
export function LanguageFlag({ locale, className }: { locale: Locale; className?: string }) {
  const common = {
    viewBox: '0 0 30 20',
    width: 18,
    height: 12,
    'aria-hidden': true,
    focusable: false,
    className
  } as const;

  if (locale === 'es') {
    return (
      <svg {...common} data-flag="es">
        <rect width="30" height="20" fill="#c60b1e" />
        <rect y="5" width="30" height="10" fill="#ffc400" />
      </svg>
    );
  }

  if (locale === 'pt') {
    return (
      <svg {...common} data-flag="br">
        <rect width="30" height="20" fill="#009c3b" />
        <path d="M15 2.2 27.6 10 15 17.8 2.4 10z" fill="#ffdf00" />
        <circle cx="15" cy="10" r="4.4" fill="#002776" />
        <path d="M10.8 9.2q4.4-1.3 8.4 1.4" stroke="#fff" strokeWidth="0.8" fill="none" />
      </svg>
    );
  }

  return (
    <svg {...common} data-flag="us">
      <rect width="30" height="20" fill="#fff" />
      {[0, 2, 4, 6, 8, 10, 12].map((stripe) => (
        <rect key={stripe} y={(stripe * 20) / 13} width="30" height={20 / 13} fill="#b22234" />
      ))}
      <rect width="12" height={(7 * 20) / 13} fill="#3c3b6e" />
    </svg>
  );
}
