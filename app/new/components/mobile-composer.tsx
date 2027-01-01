'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ArrowUp, Check, Dices, Play, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useKeyboardInset } from '@/app/components/mobile-keyboard';
import { ResetRosterButton } from './reset-roster-button';
import { useMessages } from '@/lib/i18n/client';
import { MAX_ROSTER_SIZE, MIN_ROSTER_SIZE } from '@/lib/local-matches';
import { parseRosterNames } from '@/lib/roster-names';
import { cn } from '@/lib/utils';

type MobileComposerProps = {
  /** The page has finished its load-time resets of the roster. */
  isReady: boolean;
  franchises: { franchise_id: string; franchise_name: string }[];
  selectedFranchiseId: string | null;
  onSelectSource: (franchiseId: string | null) => void;
  movies: { movie_id: string; movie_title: string }[];
  selectedMovieIds: string[];
  onToggleMovie: (movieId: string) => void;
  characterIds: string[];
  characterName: (characterId: string) => string;
  onAddNames: (names: string[]) => void;
  onRename: (characterId: string, name: string) => void;
  onRemove: (characterId: string) => void;
  onFillRandom: (count: number) => void;
  hasRosterChanges: boolean;
  onReset: () => void;
  canStart: boolean;
  isBusy: boolean;
  onStart: () => void;
};

const chipRowClassName =
  '-mx-3 flex gap-2 overflow-x-auto px-3 py-0.5 [scrollbar-width:none] sm:-mx-6 sm:px-6';
// `!`: the Eng Runbook theme squares every button.
const chipClassName =
  'inline-flex h-10 shrink-0 items-center gap-1.5 !rounded-full border px-4 text-sm font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring';
// color-mix: the theme colors are plain CSS variables, so `bg-primary/15` generates nothing.
const activeChipClassName =
  'border-primary bg-[color-mix(in_srgb,var(--cta-a)_15%,transparent)]';

/** "The Hunger Games: Catching Fire" reads "Catching Fire" under the Hunger Games chip. */
function shortMovieTitle(title: string, franchiseName: string | undefined): string {
  const prefix = `${franchiseName}: `;
  return title.startsWith(prefix) ? title.slice(prefix.length) : title;
}

/**
 * Phone setup: tributes are typed (or pasted as a list) in a dock fixed to the bottom, next to the
 * start button, so neither is ever off-screen. Wider screens use CatalogSelection + RosterPreview.
 */
export function MobileComposer(props: MobileComposerProps) {
  const { characterIds, characterName, isReady, selectedFranchiseId } = props;
  const t = useMessages();
  const [text, setText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const lastTributeRef = useRef<HTMLLIElement | null>(null);
  const earlyTextRef = useRef('');
  const previousCountRef = useRef(characterIds.length);
  const keyboardInset = useKeyboardInset();

  const count = characterIds.length;
  const missing = Math.max(0, MIN_ROSTER_SIZE - count);
  const excess = Math.max(0, count - MAX_ROSTER_SIZE);
  const franchiseName = props.franchises.find(
    (franchise) => franchise.franchise_id === selectedFranchiseId
  )?.franchise_name;
  const activeEditingId = editingId && characterIds.includes(editingId) ? editingId : null;

  useEffect(() => {
    // Keep the newest name in view while the list grows behind the dock.
    if (count > previousCountRef.current && document.activeElement === inputRef.current) {
      lastTributeRef.current?.scrollIntoView({ block: 'nearest' });
    }
    previousCountRef.current = count;
  }, [count]);

  const latestPropsRef = useRef(props);
  useLayoutEffect(() => {
    latestPropsRef.current = props;
  });

  /** Saves a name typed but not sent yet, then acts on the roster that includes it. */
  function withPendingText(action: (latest: MobileComposerProps) => void) {
    if (text !== '' || activeEditingId) {
      flushSync(() => submit(text));
    }
    action(latestPropsRef.current);
  }

  function submit(raw: string) {
    if (!isReady) {
      earlyTextRef.current += `${raw}\n`;
      setText('');
      return;
    }
    const names = parseRosterNames(raw);
    if (activeEditingId) {
      const [name, ...rest] = names;
      if (name) {
        props.onRename(activeEditingId, name);
      }
      if (rest.length > 0) {
        props.onAddNames(rest);
      }
    } else if (names.length > 0) {
      props.onAddNames(names);
    }
    setEditingId(null);
    setText('');
  }

  function onTextChange(value: string) {
    // Covers both the Enter key and a pasted list.
    if (value.includes('\n')) {
      submit(value);
    } else {
      setText(value);
    }
  }

  // On a slow connection the field is usable before the page is. earlyTextRef holds, in the order
  // it was typed, what came before React mounted (the next render would reset the field) and any
  // names sent before the page was ready (see submit).
  useEffect(() => {
    const input = inputRef.current;
    if (input && input.value !== '') {
      earlyTextRef.current = input.value;
      input.value = '';
    }
  }, []);
  useEffect(() => {
    if (!isReady || earlyTextRef.current === '') {
      return;
    }
    const early = earlyTextRef.current + text;
    earlyTextRef.current = '';
    if (early.includes('\n')) {
      latestPropsRef.current.onAddNames(parseRosterNames(early));
      setText('');
    } else {
      setText(early);
    }
  }, [isReady, text]);

  function startEditing(characterId: string) {
    if (characterId !== activeEditingId) {
      withPendingText((latest) => {
        setEditingId(characterId);
        setText(latest.characterName(characterId));
      });
    }
    inputRef.current?.focus();
  }

  return (
    <div className="contents md:hidden">
      <section className="grid min-w-0 gap-4 md:hidden" aria-label={t.setup.title}>
        <div className={chipRowClassName} role="group" aria-label={t.composer.source}>
          <button
            type="button"
            disabled={!isReady}
            aria-pressed={selectedFranchiseId === null}
            className={cn(chipClassName, selectedFranchiseId === null && activeChipClassName)}
            onClick={() => withPendingText((latest) => latest.onSelectSource(null))}
          >
            {t.composer.ownNames}
          </button>
          {props.franchises.map((franchise) => {
            const active = franchise.franchise_id === selectedFranchiseId;
            return (
              <button
                key={franchise.franchise_id}
                type="button"
                disabled={!isReady}
                aria-pressed={active}
                className={cn(chipClassName, active && activeChipClassName)}
                onClick={() => {
                  if (!active) {
                    withPendingText((latest) => latest.onSelectSource(franchise.franchise_id));
                  }
                }}
              >
                {franchise.franchise_name}
              </button>
            );
          })}
        </div>

        {selectedFranchiseId ? (
          <div className="grid min-w-0 gap-2">
            <h2 className="m-0 text-sm font-semibold text-muted-foreground">{t.composer.movies}</h2>
            <div className={chipRowClassName} role="group" aria-label={t.composer.movies}>
              {props.movies.map((movie) => {
                const active = props.selectedMovieIds.includes(movie.movie_id);
                return (
                  <button
                    key={movie.movie_id}
                    type="button"
                    data-analytics-control="movie_selection"
                    aria-pressed={active}
                    className={cn(
                      chipClassName,
                      active ? activeChipClassName : 'border-dashed text-muted-foreground'
                    )}
                    onClick={() =>
                      withPendingText((latest) => latest.onToggleMovie(movie.movie_id))
                    }
                  >
                    {active ? <Check className="size-4" aria-hidden="true" /> : null}
                    {shortMovieTitle(movie.movie_title, franchiseName)}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-3">
          <h2 className="m-0 text-lg font-bold text-foreground">{t.composer.title}</h2>
          {missing > 0 ? (
            <Button
              type="button"
              variant="outline"
              className="h-10"
              disabled={!isReady}
              onClick={() =>
                withPendingText((latest) =>
                  latest.onFillRandom(Math.max(0, MIN_ROSTER_SIZE - latest.characterIds.length))
                )
              }
            >
              <Dices data-icon="inline-start" aria-hidden="true" />
              {t.composer.fillRandom(missing)}
            </Button>
          ) : props.hasRosterChanges ? (
            <ResetRosterButton
              onReset={() => {
                setEditingId(null);
                setText('');
                props.onReset();
              }}
            />
          ) : null}
        </div>

        {count > 0 ? (
          <ul className="m-0 flex min-w-0 list-none flex-wrap gap-2 p-0" data-testid="composer-tributes">
            {characterIds.map((characterId, index) => {
              const name = characterName(characterId);
              return (
                <li
                  key={characterId}
                  ref={index === count - 1 ? lastTributeRef : undefined}
                  // The dock (about 9rem) and the keyboard cover the bottom of the page.
                  style={{ scrollMarginBottom: `calc(${keyboardInset}px + 10rem)` }}
                  className={cn(
                    'flex h-10 min-w-0 max-w-full items-center rounded-full border bg-card',
                    characterId === activeEditingId && 'border-primary ring-1 ring-primary'
                  )}
                >
                  <button
                    type="button"
                    className="h-full min-w-0 truncate rounded-l-full pl-4 pr-1 text-[15px] font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={t.roster.editName(name)}
                    onClick={() => startEditing(characterId)}
                  >
                    {name}
                  </button>
                  <button
                    type="button"
                    className="grid h-full w-10 shrink-0 place-items-center rounded-r-full text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={t.roster.removeName(name)}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      if (characterId === activeEditingId) {
                        setEditingId(null);
                        setText('');
                      }
                      props.onRemove(characterId);
                    }}
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="m-0 text-muted-foreground">{t.composer.empty}</p>
        )}
      </section>

      <div
        data-keyboard-dock
        className="fixed inset-x-0 bottom-0 z-40 grid gap-3 border-t bg-card px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-3 sm:px-6 md:hidden"
        style={{ bottom: keyboardInset }}
      >
        <form
          className="flex items-center gap-1 rounded-xl border bg-background p-1 pl-3 focus-within:ring-2 focus-within:ring-ring"
          onSubmit={(event) => {
            event.preventDefault();
            submit(text);
          }}
        >
          {/* A textarea, not an input: an input drops the line breaks of a pasted list. */}
          <textarea
            ref={inputRef}
            rows={1}
            className="h-10 min-w-0 flex-1 resize-none overflow-hidden whitespace-nowrap bg-transparent py-2 leading-6 text-foreground outline-none placeholder:text-muted-foreground"
            aria-label={activeEditingId ? t.composer.renameAria : t.composer.inputAria}
            placeholder={t.composer.placeholder}
            autoComplete="off"
            value={text}
            onChange={(event) => onTextChange(event.target.value)}
          />
          <button
            type="submit"
            aria-label={activeEditingId ? t.composer.saveName : t.composer.addName}
            disabled={text.trim() === ''}
            className={cn(
              'grid size-10 shrink-0 place-items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring',
              // Not `disabled:bg-*`: the Eng Runbook theme overrides it wherever bg-primary is set.
              text.trim() === ''
                ? 'bg-secondary text-muted-foreground'
                : 'bg-primary text-primary-foreground'
            )}
            // Keep the keyboard open so the next name can be typed straight away.
            onMouseDown={(event) => event.preventDefault()}
          >
            {activeEditingId ? (
              <Check className="size-5" aria-hidden="true" />
            ) : (
              <ArrowUp className="size-5" aria-hidden="true" />
            )}
          </button>
        </form>

        <div className="flex items-center gap-4">
          <div className="grid min-w-0 flex-1 gap-2">
            <strong className="text-sm text-foreground" role="status" data-testid="composer-count">
              {excess > 0
                ? t.composer.countOverMax(count, MAX_ROSTER_SIZE)
                : missing > 0
                  ? t.composer.countOfMin(count, MIN_ROSTER_SIZE)
                  : t.composer.count(count)}
            </strong>
            <span className="flex gap-1" aria-hidden="true">
              {Array.from({ length: MIN_ROSTER_SIZE }, (_, index) => (
                <span
                  key={index}
                  className={cn(
                    'h-1.5 flex-1 rounded-full',
                    index < count ? 'bg-primary' : 'bg-border'
                  )}
                />
              ))}
            </span>
          </div>
          {props.canStart ? (
            <Button
              type="button"
              className="h-12 px-5 text-base font-bold"
              aria-label={t.setup.startAria}
              disabled={props.isBusy}
              onClick={() =>
                withPendingText((latest) => {
                  // The pending name can push the roster over the maximum.
                  if (latest.canStart) {
                    latest.onStart();
                  }
                })
              }
            >
              <Play data-icon="inline-start" aria-hidden="true" />
              {t.setup.start}
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              className="h-12 px-5 text-base font-bold"
              onClick={() => {
                if (missing > 0) {
                  inputRef.current?.focus();
                }
              }}
            >
              {excess > 0 ? t.composer.excess(excess) : t.composer.missing(missing)}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
