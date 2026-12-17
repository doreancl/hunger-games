import { NextResponse, userAgent, type NextRequest } from 'next/server';
import {
  LOCALE_COOKIE,
  LOCALE_COOKIE_MAX_AGE_SECONDS,
  ROOT_LOCALE,
  UNSUPPORTED_LANGUAGE_COOKIE,
  detectLocaleFromAcceptLanguage,
  isBotUserAgent,
  isLocale,
  localeHomePath,
  type Locale
} from '@/lib/i18n/config';

/**
 * First-visit language routing for `/` only.
 * - Crawlers are never redirected: every language has its own indexable URL.
 * - A remembered choice (cookie) wins over the browser language.
 * - Otherwise use Accept-Language; unsupported languages go to the fallback locale and are
 *   flagged in a short-lived cookie so the client can report them.
 * No IP geolocation.
 */
export function middleware(request: NextRequest) {
  const userAgentHeader = request.headers.get('user-agent');
  if (userAgent(request).isBot || isBotUserAgent(userAgentHeader)) {
    return NextResponse.next();
  }

  const remembered = request.cookies.get(LOCALE_COOKIE)?.value;
  if (isLocale(remembered)) {
    return remembered === ROOT_LOCALE ? NextResponse.next() : redirectTo(request, remembered);
  }

  const detection = detectLocaleFromAcceptLanguage(request.headers.get('accept-language'));
  if (detection.kind === 'none') {
    return NextResponse.next();
  }

  const response =
    detection.locale === ROOT_LOCALE ? NextResponse.next() : redirectTo(request, detection.locale);
  response.cookies.set(LOCALE_COOKIE, detection.locale, {
    path: '/',
    maxAge: LOCALE_COOKIE_MAX_AGE_SECONDS,
    sameSite: 'lax'
  });
  if (detection.kind === 'unsupported') {
    response.cookies.set(UNSUPPORTED_LANGUAGE_COOKIE, detection.language, {
      path: '/',
      maxAge: 60 * 10,
      sameSite: 'lax'
    });
  }
  return response;
}

function redirectTo(request: NextRequest, locale: Locale): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = localeHomePath(locale);
  const response = NextResponse.redirect(url, 307);
  response.headers.set('Cache-Control', 'private, no-store');
  response.headers.set('Vary', 'Accept-Language, Cookie');
  return response;
}

export const config = {
  matcher: ['/']
};
