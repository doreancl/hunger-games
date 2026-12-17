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

export function ThemeHeader() {
  const pathname = usePathname();
  const [helpOpen, setHelpOpen] = useState(false);
  const locale = useLocale();
  const t = useMessages();
  const homePath = localeHomePath(locale);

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
    <header className="static bg-background transition-colors">
      <div className="flex  flex-wrap items-end gap-3 px-7 pb-5 pt-6">
        <Link
          href={homePath}
          className="font-mono text-base font-semibold uppercase tracking-[0.06em] text-muted-foreground no-underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          Hunger Games
        </Link>

        <nav className="ml-auto flex flex-wrap gap-1.5" aria-label={t.nav.ariaLabel}>
          <Link
            href={homePath}
            className={cn(
              'rounded-full px-3 py-1.5 font-mono text-sm font-semibold uppercase tracking-[0.04em] text-muted-foreground no-underline outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
              (pathname === homePath || pathname.startsWith('/sessions/')) &&
                'border border-primary/30 bg-primary/10 text-primary'
            )}
          >
            {t.nav.newMatch}
          </Link>
          <Link
            href="/sessions"
            className={cn(
              'rounded-full px-3 py-1.5 font-mono text-sm font-semibold uppercase tracking-[0.04em] text-muted-foreground no-underline outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
              pathname === '/sessions' && 'border border-primary/30 bg-primary/10 text-primary'
            )}
          >
            {t.nav.history}
          </Link>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-sm font-semibold uppercase tracking-[0.04em] text-muted-foreground no-underline outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            onClick={() => setHelpOpen(true)}
          >
            <HelpCircle className="size-3.5" aria-hidden="true" />
            {t.nav.help}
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
