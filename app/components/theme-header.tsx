'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { HelpCircle } from 'lucide-react';
import { HelpFeedbackDialog } from '@/app/components/help-feedback-dialog';
import { LanguageSwitcher } from '@/app/components/language-switcher';
import { useLocale, useMessages } from '@/lib/i18n/client';
import { localeHomePath } from '@/lib/i18n/config';
import { OPEN_HELP_FEEDBACK_EVENT } from '@/lib/help-feedback-events';
import { cn } from '@/lib/utils';
import {
  DEFAULT_LOBBY_THEME,
  isLobbyTheme,
  LOBBY_THEMES,
  LOBBY_THEME_STORAGE_KEY,
  type LobbyTheme
} from '@/lib/lobby-theme';

function applyTheme(theme: LobbyTheme): void {
  document.documentElement.setAttribute('data-lobby-theme', theme);
}

function useLobbyTheme(): {
  theme: LobbyTheme;
  onSwapTheme: (nextTheme: LobbyTheme) => void;
} {
  const [theme, setTheme] = useState<LobbyTheme>(DEFAULT_LOBBY_THEME);

  useEffect(() => {
    const raw = window.localStorage.getItem(LOBBY_THEME_STORAGE_KEY);
    if (!raw || !isLobbyTheme(raw)) {
      applyTheme(DEFAULT_LOBBY_THEME);
      return;
    }

    setTheme(raw);
    applyTheme(raw);
  }, []);

  function onSwapTheme(nextTheme: LobbyTheme): void {
    setTheme(nextTheme);
    window.localStorage.setItem(LOBBY_THEME_STORAGE_KEY, nextTheme);
    applyTheme(nextTheme);
  }

  return { theme, onSwapTheme };
}

const navItemClassName =
  'relative flex items-center whitespace-nowrap px-2 text-[15px] font-medium text-muted-foreground no-underline outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring min-[360px]:px-2.5 sm:px-3';
/** The underline sits on the header's bottom border. `!`: the theme also colors muted text. */
const activeNavItemClassName =
  "!text-foreground after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:bg-primary after:content-[''] min-[360px]:after:inset-x-2.5 sm:after:inset-x-3";

export function ThemeHeader() {
  const pathname = usePathname();
  const [helpOpen, setHelpOpen] = useState(false);
  const locale = useLocale();
  const t = useMessages();
  const homePath = localeHomePath(locale);
  const isNewMatch = pathname === homePath || pathname.startsWith('/sessions/');
  const isHistory = pathname === '/sessions';

  useEffect(() => {
    function onOpenHelpFeedback(): void {
      setHelpOpen(true);
    }

    window.addEventListener(OPEN_HELP_FEEDBACK_EVENT, onOpenHelpFeedback);
    return () => {
      window.removeEventListener(OPEN_HELP_FEEDBACK_EVENT, onOpenHelpFeedback);
    };
  }, []);

  return (
    <header className="border-b bg-background px-3 transition-colors sm:px-6">
      <div className="mx-auto flex h-14 max-w-[1180px] items-stretch justify-between gap-2">
        <Link
          href={homePath}
          className="flex items-center whitespace-nowrap rounded-md text-base font-extrabold tracking-[-0.02em] text-foreground no-underline outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          Hunger Games
        </Link>

        <nav className="-mr-3 flex items-stretch sm:gap-2" aria-label={t.nav.ariaLabel}>
          <Link
            href={homePath}
            aria-current={isNewMatch ? 'page' : undefined}
            className={cn(navItemClassName, isNewMatch && activeNavItemClassName)}
          >
            {t.nav.newMatch}
          </Link>
          <Link
            href="/sessions"
            aria-current={isHistory ? 'page' : undefined}
            className={cn(navItemClassName, isHistory && activeNavItemClassName)}
          >
            {t.nav.history}
          </Link>
          <button
            type="button"
            className={cn(navItemClassName, 'min-w-11 justify-center')}
            aria-label={t.nav.help}
            onClick={() => setHelpOpen(true)}
          >
            <HelpCircle className="size-5 sm:hidden" aria-hidden="true" />
            {/* A span: the Eng Runbook theme sets its own text size on buttons. */}
            <span className="text-[15px] max-sm:hidden">{t.nav.help}</span>
          </button>
        </nav>
      </div>
      <HelpFeedbackDialog open={helpOpen} onOpenChange={setHelpOpen} />
    </header>
  );
}

export function ThemeFooter() {
  const { theme, onSwapTheme } = useLobbyTheme();
  const t = useMessages();

  return (
    <footer className="border-t bg-background transition-colors">
      <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-end gap-4 px-3 py-3.5 max-[900px]:justify-stretch">
        <LanguageSwitcher />
        <label className="flex items-center gap-2 text-[0.74rem] font-semibold text-muted-foreground max-[900px]:w-full">
          <span className="uppercase tracking-[0.04em]">{t.nav.theme}</span>
          <select
            className="min-w-[180px] cursor-pointer rounded-lg border bg-card py-1.5 pl-2.5 pr-8 text-[0.78rem] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring max-[900px]:w-full"
            value={theme}
            onChange={(event) => {
              const nextTheme = event.target.value;
              if (isLobbyTheme(nextTheme)) {
                onSwapTheme(nextTheme);
              }
            }}
            aria-label={t.nav.themeAria}
          >
            {LOBBY_THEMES.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>
    </footer>
  );
}
