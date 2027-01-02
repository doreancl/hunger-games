'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, Save, Share2, X } from 'lucide-react';
import {
  createLocalMatchFromSetup,
  getSetupValidation,
  loadLocalMatchesFromStorage,
  MAX_ROSTER_SIZE,
  RANDOM_ROSTER_SIZE,
  startFillCount,
  saveLocalMatchesToStorage,
  type LocalMatchSummary
} from '@/lib/local-matches';
import {
  clearLocalRuntimeFromStorage,
  estimateLocalRuntimeSnapshotBytes,
  loadLocalRuntimeFromStorage,
  buildLocalRuntimeEnvelope,
  type LocalRuntimeSnapshot,
  saveLocalRuntimeToStorage
} from '@/lib/local-runtime';
import { loadRosterNames, syncRosterNames, type RosterNames } from '@/lib/local-roster-names';
import { loadLocalPrefsFromStorage, saveLocalPrefsToStorage } from '@/lib/local-prefs';
import { deriveCatalogSelectionFromRoster, getLobbyStatus, shortId } from '@/lib/match-ux';
import { classifyAdvanceFailure, recoveryMessageForAdvanceFailure } from '@/lib/runtime-recovery';
import {
  buildCharacterLabel,
  DEFAULT_FRANCHISE_CATALOG_SOURCE,
  DEFAULT_CHARACTERS,
  DEFAULT_EVENT_PROFILE,
  DEFAULT_SIMULATION_SPEED,
  DEFAULT_SURPRISE_LEVEL,
  EMPTY_FEED,
  EVENT_TYPE_LABEL,
  FIRST_AUTOPLAY_DELAY_MS,
  SPEED_INTERVAL_MS,
  TRANSITION_FADE_OUT_MS,
  TRANSITION_LONG_WAIT_MS,
  TRANSITION_MIN_VISIBLE_MS,
  TRANSITION_STORAGE_KEY,
  countAlive,
  createBrowserUuid,
  feedFromAdvance,
  feedFromSnapshot,
  formatBytes,
  normalizeCatalogWithObservability,
  getRuntimeMatch,
  getRuntimeSettings,
  relationDelta,
  relationToneKey,
  requestJson,
  sessionSizeTone,
  sessionToneBadgeVariant,
  waitMs,
  type PlaybackSpeed,
  type TransitionOverlayState,
  collectRosterNames,
  nextDefaultRosterName,
  restoreRosterNames
} from './match-studio-logic';
import { useRosterSelection } from './use-roster-selection';
import { CatalogSelection } from './components/catalog-selection';
import { MobileComposer } from './components/mobile-composer';
import { RosterPreview } from './components/roster-preview';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { pickUnusedNames } from '@/lib/roster-names';
import { cn } from '@/lib/utils';
import { captureProductEvent } from '@/lib/product-analytics';
import { getExperimentVariant } from '@/lib/posthog-client';
import { useLocale, useMessages } from '@/lib/i18n/client';
import { localeHomePath } from '@/lib/i18n/config';
import { HOME_FAQ_BY_LOCALE } from '@/lib/i18n/seo';
import type {
  AdvanceTurnResponse,
  MatchSnapshot,
  CreateMatchRequest,
  CreateMatchResponse,
  EventType,
  ParticipantState,
  SimulationSpeed,
  StartMatchResponse
} from '@/lib/domain/types';

const setupGridClassName = 'grid gap-[14px]';
const cardClassName = 'rounded-xl border bg-card px-6 py-[22px]';
const cardTitleClassName =
  'm-0 font-sans text-xl font-bold leading-tight tracking-[-0.005em] text-foreground';
const cardHintClassName = 'mb-3 mt-1 text-muted-foreground';
const controlLabelClassName = 'grid min-w-0 gap-1 text-[0.94rem]';
const selectClassName =
  'w-full min-w-0 rounded-md border border-input bg-card px-3 py-2 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring';
const speedButtonClassName =
  'grid min-h-11 w-full min-w-0 cursor-pointer place-items-center rounded-full border bg-card px-2.5 py-1.5 font-semibold text-foreground disabled:cursor-not-allowed disabled:opacity-60 md:w-auto';
const activeSpeedButtonClassName = 'border-primary/70 bg-primary text-primary-foreground';
const tagClassName = 'rounded-full bg-secondary px-2 py-[3px] text-[0.78rem] text-foreground';
const RANDOM_ROSTER_NAMES = [
  'Alma',
  'Bruno',
  'Camila',
  'Dante',
  'Elena',
  'Facundo',
  'Greta',
  'Hugo',
  'Iris',
  'Julian',
  'Lara',
  'Mateo',
  'Nora',
  'Oscar',
  'Paz',
  'Rafa',
  'Sofia',
  'Tomas',
  'Vera',
  'Zoe'
];
// Mixed with the theme's ink so the text reads on both dark and light themes.
const participantEventTagClassName: Record<'eliminated' | 'harmful' | 'beneficial' | 'neutral', string> = {
  eliminated: 'border border-[#ef4444]/35 bg-[#ef4444]/15 text-[color:color-mix(in_srgb,#ef4444_50%,var(--ink))]',
  harmful: 'border border-[#f97316]/35 bg-[#f97316]/15 text-[color:color-mix(in_srgb,#f97316_50%,var(--ink))]',
  beneficial: 'border border-[#22c55e]/35 bg-[#22c55e]/15 text-[color:color-mix(in_srgb,#22c55e_50%,var(--ink))]',
  neutral: 'border border-[#38bdf8]/35 bg-[#38bdf8]/15 text-[color:color-mix(in_srgb,#38bdf8_50%,var(--ink))]'
};
const eventTypeStyle: Record<EventType, { item: string; label: string }> = {
  combat: {
    item: 'border-[#ef4444]/30 bg-[#ef4444]/[0.07]',
    label: 'border-[#ef4444]/25 bg-[#2b171a] text-[#fca5a5]'
  },
  alliance: {
    item: 'border-[#22c55e]/30 bg-[#22c55e]/[0.07]',
    label: 'border-[#22c55e]/25 bg-[#10261a] text-[#86efac]'
  },
  betrayal: {
    item: 'border-[#f97316]/30 bg-[#f97316]/[0.08]',
    label: 'border-[#f97316]/25 bg-[#2d1d10] text-[#fdba74]'
  },
  resource: {
    item: 'border-[#38bdf8]/30 bg-[#38bdf8]/[0.07]',
    label: 'border-[#38bdf8]/25 bg-[#102431] text-[#7dd3fc]'
  },
  hazard: {
    item: 'border-[#facc15]/35 bg-[#facc15]/[0.08]',
    label: 'border-[#facc15]/25 bg-[#302812] text-[#fde047]'
  },
  surprise: {
    item: 'border-[#a78bfa]/30 bg-[#a78bfa]/[0.08]',
    label: 'border-[#a78bfa]/25 bg-[#211a35] text-[#c4b5fd]'
  }
};

function participantEventTone(
  event: { type: EventType; eliminated_character_ids?: string[] },
  characterId: string
): keyof typeof participantEventTagClassName {
  if (event.eliminated_character_ids?.includes(characterId)) {
    return 'eliminated';
  }

  if (event.type === 'combat' || event.type === 'betrayal' || event.type === 'hazard') {
    return 'harmful';
  }

  if (event.type === 'alliance' || event.type === 'resource') {
    return 'beneficial';
  }

  return 'neutral';
}

type MatchStudioPageProps = {
  sessionMatchId?: string | null;
  prefillMatchId?: string | null;
};

function buildRuntimeFromSnapshot(
  state: MatchSnapshot,
  winnerId: string | null = null
): LocalRuntimeSnapshot {
  const runtime = buildLocalRuntimeEnvelope(state, winnerId);

  return {
    ...runtime,
    feed: feedFromSnapshot(state)
  };
}

const INFO_MESSAGE_TIMEOUT_MS = 6000;
const PRESET_ROSTER_EXPERIMENT_FLAG = 'hg-home-preset-roster';
const PRESET_ROSTER_FRANCHISE_ID = 'thg';

export function MatchStudioPage({
  sessionMatchId = null,
  prefillMatchId = null
}: MatchStudioPageProps) {
  const router = useRouter();
  const locale = useLocale();
  const t = useMessages();
  const homeFaq = HOME_FAQ_BY_LOCALE[locale];
  const [catalogResult, setCatalogResult] = useState(() =>
    normalizeCatalogWithObservability(DEFAULT_FRANCHISE_CATALOG_SOURCE, 'default_catalog_bootstrap')
  );
  const [selectedCharacters, setSelectedCharacters] = useState<string[]>(DEFAULT_CHARACTERS);
  const [simulationSpeed, setSimulationSpeed] = useState<SimulationSpeed>(DEFAULT_SIMULATION_SPEED);
  const [eventProfile, setEventProfile] = useState<'balanced' | 'aggressive' | 'chaotic'>(
    DEFAULT_EVENT_PROFILE
  );
  const [surpriseLevel, setSurpriseLevel] = useState<'low' | 'normal' | 'high'>(
    DEFAULT_SURPRISE_LEVEL
  );
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [localMatches, setLocalMatches] = useState<LocalMatchSummary[]>([]);
  const [runtime, setRuntime] = useState<LocalRuntimeSnapshot | null>(null);
  const [autosaveEnabled, setAutosaveEnabled] = useState(true);
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>('pause');
  const [filterCharacterId, setFilterCharacterId] = useState<'all' | string>('all');
  const [filterEventType, setFilterEventType] = useState<'all' | EventType>('all');
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [hasHydrated, setHasHydrated] = useState(false);
  const [hasLoadedLocalState, setHasLoadedLocalState] = useState(false);
  const [isSetupSettled, setIsSetupSettled] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const hasFailedStartRef = useRef(false);
  const [latestFeedEventId, setLatestFeedEventId] = useState<string | null>(null);
  const [hasAutoResumed, setHasAutoResumed] = useState(false);
  const [hasAutoPrefilled, setHasAutoPrefilled] = useState(false);
  const [transitionOverlay, setTransitionOverlay] = useState<TransitionOverlayState | null>(null);
  const [autoplayReadyAt, setAutoplayReadyAt] = useState<number | null>(null);
  const [rosterNameOverrides, setRosterNameOverrides] = useState<Record<string, string>>({});
  const [newRosterCharacterId, setNewRosterCharacterId] = useState<string | null>(null);
  const [isScratchMode, setIsScratchMode] = useState(true);
  const isSessionView = sessionMatchId !== null;

  const catalogCharacters = catalogResult.catalog.characters;
  const moveNameOverrides = useCallback((replacedIds: Record<string, string>) => {
    setRosterNameOverrides((previous) =>
      Object.fromEntries(
        Object.entries(previous).map(([characterId, name]) => [
          replacedIds[characterId] ?? characterId,
          name
        ])
      )
    );
  }, []);
  const {
    selectedFranchiseId,
    selectedMovieIds,
    franchiseOptions,
    moviesForSelectedFranchise,
    selectableCharacters,
    setupRosterPreview,
    hasEmptySelectionState,
    isCatalogEmpty,
    onSelectFranchise,
    presetFranchise,
    switchSource,
    toggleMovie,
    toggleCharacter,
    toggleAllCharacters,
    setSelectionFromRoster,
    resetSelection
  } = useRosterSelection({
    catalogResult,
    selectedCharacters,
    setSelectedCharacters,
    onCharactersReplaced: moveNameOverrides
  });
  const characterById = useMemo(
    () =>
      new Map(
        catalogCharacters.map((character) => [character.character_key, character] as const)
      ),
    [catalogCharacters]
  );
  const runtimeSnapshot = useMemo(() => runtime?.snapshot_envelope.snapshot ?? null, [runtime]);
  const runtimeMatch = runtimeSnapshot?.match;
  const runtimeParticipants = useMemo(
    () => runtimeSnapshot?.participants ?? [],
    [runtimeSnapshot]
  );
  const runtimeMatchId = runtimeMatch?.id;
  const runtimePhase = runtimeMatch?.phase;
  const runtimeParticipantByCharacterId = useMemo(() => {
    const entries = runtimeParticipants.map((participant) => [
      participant.character_id,
      participant
    ] as const) ?? [];
    return new Map(entries);
  }, [runtimeParticipants]);
  const characterName = useCallback(
    (characterId: string): string => {
      const character = characterById.get(characterId);
      if (!character) {
        return characterId;
      }
      return buildCharacterLabel(character);
    },
    [characterById]
  );
  const displayCharacterName = useCallback(
    (characterId: string): string => {
      // A match started without typed names carries the character id as the display name.
      const name = runtimeParticipantByCharacterId.get(characterId)?.display_name;
      return name && name !== characterId ? name : characterName(characterId);
    },
    [characterName, runtimeParticipantByCharacterId]
  );
  const displayEventText = useCallback(
    (text: string, characterIds: string[]): string =>
      characterIds.reduce(
        (nextText, characterId) => nextText.replaceAll(characterId, displayCharacterName(characterId)),
        text
      ),
    [displayCharacterName]
  );
  const rosterCharacterName = useCallback(
    (characterId: string): string => rosterNameOverrides[characterId] ?? characterName(characterId),
    [characterName, rosterNameOverrides]
  );
  const startParticipantNames = useMemo(
    () =>
      selectedCharacters.map((characterId) => {
        const displayName = rosterCharacterName(characterId).trim();
        return (displayName === '' ? characterName(characterId) : displayName).slice(0, 40);
      }),
    [characterName, rosterCharacterName, selectedCharacters]
  );
  const hasRosterNameOverrides = Object.keys(rosterNameOverrides).length > 0;
  const originalRosterCharacterIds = useMemo(
    () =>
      setupRosterPreview.mode === 'catalog'
        ? setupRosterPreview.characterIds
        : [],
    [setupRosterPreview]
  );
  const hasRosterSelectionChanges = useMemo(() => {
    if (selectedCharacters.length !== originalRosterCharacterIds.length) {
      return true;
    }

    return selectedCharacters.some(
      (characterId, index) => characterId !== originalRosterCharacterIds[index]
    );
  }, [originalRosterCharacterIds, selectedCharacters]);
  const hasRosterChanges = hasRosterNameOverrides || hasRosterSelectionChanges;
  const setupValidation = useMemo(
    () => getSetupValidation(selectedCharacters),
    [selectedCharacters]
  );
  // Duplicating replaces the roster once the saved match loads, so names must wait for that.
  const isSetupReady = isSetupSettled && (!prefillMatchId || hasAutoPrefilled);
  const setupCanStart = setupValidation.is_valid && !isCatalogEmpty && isSetupReady;
  const randomNamesAtStart = startFillCount(selectedCharacters.length);

  const aliveCount = runtime
    ? countAlive(runtimeParticipants)
    : selectedCharacters.length;
  const totalParticipants = runtime
    ? runtimeParticipants.length
    : selectedCharacters.length;
  const eliminatedCount = Math.max(0, totalParticipants - aliveCount);
  const currentPhase = runtimeMatch?.cycle_phase ?? 'setup';
  const currentTurn = runtimeMatch?.turn_number ?? 0;
  const tensionValue = runtimeMatch?.tension_level ?? Math.min(100, 10 + selectedCharacters.length * 4);
  const matchRunState = runtimeMatch?.phase === 'finished'
    ? 'finished'
    : playbackSpeed === 'pause'
      ? 'paused'
      : 'active';
  const matchRunLabel = t.labels.runState[matchRunState];
  const matchRunSpeedLabel = matchRunState === 'finished'
    ? t.labels.speedFinal
    : matchRunState === 'paused'
      ? t.labels.speedPaused
      : playbackSpeed;
  const currentPhaseLabel =
    matchRunState === 'finished' ? t.labels.phaseFinished : t.labels.phase[currentPhase];
  const currentPhaseDetail = matchRunState === 'finished'
    ? t.labels.phaseDetailFinished
    : t.labels.phaseDetailRunning;

  const feed = runtime?.feed ?? EMPTY_FEED;
  const currentSessionSizeBytes = runtime ? estimateLocalRuntimeSnapshotBytes(runtime) : 0;
  const currentSessionSizeLabel = formatBytes(currentSessionSizeBytes);
  const currentSessionSizeTone = sessionSizeTone(currentSessionSizeBytes);
  const isTransitioning = transitionOverlay !== null;
  const filteredFeed = useMemo(
    () =>
      feed.filter((event) => {
        const matchesType = filterEventType === 'all' || event.type === filterEventType;
        const matchesCharacter =
          filterCharacterId === 'all' || event.character_ids.includes(filterCharacterId);
        return matchesType && matchesCharacter;
      }),
    [feed, filterCharacterId, filterEventType]
  );

  const relationHighlights = useMemo(() => {
    const scoreByPair = new Map<string, { pair: [string, string]; score: number }>();

    for (const event of feed) {
      if (event.character_ids.length < 2) {
        continue;
      }

      const pair: [string, string] = [event.character_ids[0], event.character_ids[1]].sort(
        (left, right) => left.localeCompare(right)
      ) as [string, string];
      const key = `${pair[0]}|${pair[1]}`;
      const previous = scoreByPair.get(key);
      const nextScore = (previous?.score ?? 0) + relationDelta(event.type);

      scoreByPair.set(key, {
        pair,
        score: nextScore
      });
    }

    return [...scoreByPair.values()]
      .sort((left, right) => Math.abs(right.score) - Math.abs(left.score))
      .slice(0, 5);
  }, [feed]);

  const participantStatusList = useMemo(() => {
    if (!runtime) {
      return [];
    }

    return [...runtimeParticipants].sort((left, right) => {
      if (left.status === right.status) {
        return right.current_health - left.current_health;
      }

      const order: Record<ParticipantState['status'], number> = {
        alive: 0,
        injured: 1,
        eliminated: 2
      };
      return order[left.status] - order[right.status];
    });
  }, [runtime, runtimeParticipants]);

  const characterFilterOptions = useMemo(() => {
    const source = runtimeParticipants.length > 0
      ? runtimeParticipants.map((participant) => participant.character_id)
      : selectedCharacters;
    const unique = [...new Set(source)];
    return unique.map((characterId) => ({ id: characterId, name: displayCharacterName(characterId) }));
  }, [displayCharacterName, runtimeParticipants, selectedCharacters]);

  const applySetupFromMatch = useCallback((match: LocalMatchSummary) => {
    setRosterNameOverrides(
      restoreRosterNames(
        match.roster_character_ids,
        loadRosterNames(window.localStorage, match.id),
        t.roster.defaultName
      )
    );
    setNewRosterCharacterId(null);
    setSelectedCharacters(match.roster_character_ids);
    setSelectionFromRoster(match.roster_character_ids);
    setSimulationSpeed(match.settings.simulation_speed);
    setEventProfile(match.settings.event_profile);
    setSurpriseLevel(match.settings.surprise_level);
    // Scratch mode hides the movie list, so leave it when the roster maps to a franchise.
    const { selectedFranchiseId: franchiseId } = deriveCatalogSelectionFromRoster(
      match.roster_character_ids,
      catalogCharacters
    );
    setIsScratchMode(franchiseId === null);
  }, [catalogCharacters, setSelectionFromRoster, t]);

  const resetSetupToDefaults = useCallback(() => {
    setRosterNameOverrides({});
    setNewRosterCharacterId(null);
    setIsScratchMode(true);
    resetSelection();
    setSimulationSpeed(DEFAULT_SIMULATION_SPEED);
    setEventProfile(DEFAULT_EVENT_PROFILE);
    setSurpriseLevel(DEFAULT_SURPRISE_LEVEL);
  }, [resetSelection]);

  const clearEditorStateForNewMatch = useCallback(() => {
    setRuntime(null);
    setPlaybackSpeed(DEFAULT_SIMULATION_SPEED);
    setFilterCharacterId('all');
    setFilterEventType('all');
    setLatestFeedEventId(null);
    resetSetupToDefaults();
  }, [resetSetupToDefaults]);

  useEffect(() => {
    if (!infoMessage) {
      return;
    }
    const timeoutId = window.setTimeout(() => setInfoMessage(null), INFO_MESSAGE_TIMEOUT_MS);
    return () => window.clearTimeout(timeoutId);
  }, [infoMessage]);

  useEffect(() => {
    setHasHydrated(true);
  }, []);

  useEffect(() => {
    const raw = window.sessionStorage.getItem(TRANSITION_STORAGE_KEY);
    if (!raw) {
      return;
    }

    let parsed: { direction?: string; startedAt?: number } | null = null;
    try {
      parsed = JSON.parse(raw) as { direction?: string; startedAt?: number };
    } catch {
      window.sessionStorage.removeItem(TRANSITION_STORAGE_KEY);
      return;
    }

    if (parsed?.direction !== 'lobby_to_match' || typeof parsed.startedAt !== 'number') {
      return;
    }

    window.sessionStorage.removeItem(TRANSITION_STORAGE_KEY);

    const elapsedMs = Date.now() - parsed.startedAt;
    const remainingMinMs = Math.max(0, TRANSITION_MIN_VISIBLE_MS - elapsedMs);
    const remainingLongWaitMs = Math.max(0, TRANSITION_LONG_WAIT_MS - elapsedMs);
    let longWaitId = 0;

    setTransitionOverlay({
      direction: 'lobby_to_match',
      showLongWait: elapsedMs >= TRANSITION_LONG_WAIT_MS,
      isExiting: false
    });

    if (elapsedMs < TRANSITION_LONG_WAIT_MS) {
      longWaitId = window.setTimeout(() => {
        setTransitionOverlay((current) => {
          if (!current || current.direction !== 'lobby_to_match' || current.isExiting) {
            return current;
          }

          return { ...current, showLongWait: true };
        });
      }, remainingLongWaitMs);
    }

    void (async () => {
      if (remainingMinMs > 0) {
        await waitMs(remainingMinMs);
      }

      window.clearTimeout(longWaitId);
      setTransitionOverlay((current) =>
        current ? { ...current, isExiting: true } : current
      );
      await waitMs(TRANSITION_FADE_OUT_MS);
      setTransitionOverlay(null);
    })();

    return () => {
      window.clearTimeout(longWaitId);
    };
  }, []);

  useEffect(() => {
    if (!hasHydrated) {
      return;
    }

    setHasLoadedLocalState(false);

    const prefs = loadLocalPrefsFromStorage(window.localStorage);
    setAutosaveEnabled(prefs.autosave_enabled);

    const { matches, error } = loadLocalMatchesFromStorage(window.localStorage);
    const runtimeLoad = prefs.autosave_enabled
      ? loadLocalRuntimeFromStorage(window.localStorage)
      : { runtime: null, error: null };
    setLocalMatches(matches);

      const loadedRuntimeMatch = runtimeLoad.runtime
        ? getRuntimeMatch(runtimeLoad.runtime.snapshot_envelope.snapshot)
        : null;
      const loadedRuntimeMatchId = loadedRuntimeMatch ? loadedRuntimeMatch.id : null;
      const loadedRuntimeSettings = runtimeLoad.runtime
        ? getRuntimeSettings(runtimeLoad.runtime.snapshot_envelope.snapshot)
        : null;
      const loadedRuntimePhase = loadedRuntimeMatch?.phase;
      if (sessionMatchId && loadedRuntimeMatchId === sessionMatchId) {
        setRuntime(runtimeLoad.runtime);
        setPlaybackSpeed(
        loadedRuntimePhase === 'running'
          ? loadedRuntimeSettings?.simulation_speed ?? DEFAULT_SIMULATION_SPEED
          : 'pause'
      );
      setAutoplayReadyAt(
        loadedRuntimePhase === 'running'
          ? Date.now() + FIRST_AUTOPLAY_DELAY_MS
          : null
      );
      const runtimeMatch = matches.find((candidate) => candidate.id === loadedRuntimeMatchId);
      if (runtimeMatch) {
        applySetupFromMatch(runtimeMatch);
      }
    } else {
      setRuntime(null);
      setAutoplayReadyAt(null);
      if (!sessionMatchId) {
        clearEditorStateForNewMatch();
      }
    }

    if (error) {
      setInfoMessage(error);
      // There is nothing to duplicate from, so the setup must not wait for it.
      setHasAutoPrefilled(true);
      return;
    }

    if (runtimeLoad.error) {
      setInfoMessage(runtimeLoad.error);
    }

    setHasLoadedLocalState(true);
  }, [
    applySetupFromMatch,
    clearEditorStateForNewMatch,
    hasHydrated,
    sessionMatchId
  ]);

  useEffect(() => {
    if (!hasHydrated || isBusy || isSessionView) {
      return;
    }
    if (hasFailedStartRef.current) {
      // Keep the roster so the person can try again.
      hasFailedStartRef.current = false;
      return;
    }

    clearEditorStateForNewMatch();
  }, [clearEditorStateForNewMatch, hasHydrated, isBusy, isSessionView]);

  // Declared after the two effects above, which clear the setup on load: from here on it is safe
  // to add tributes.
  useEffect(() => {
    if (hasHydrated) {
      setIsSetupSettled(true);
    }
  }, [hasHydrated]);

  const persistLocalMatches = useCallback((
    nextMatches: LocalMatchSummary[],
    addedNames?: { matchId: string; names: RosterNames | undefined }
  ) => {
    setLocalMatches(nextMatches);

    const saveResult = saveLocalMatchesToStorage(window.localStorage, nextMatches);
    if (!saveResult.ok) {
      setInfoMessage(saveResult.error);
      return;
    }
    syncRosterNames(window.localStorage, nextMatches.map((match) => match.id), addedNames);
  }, []);

  useEffect(() => {
    if (!hasHydrated || !runtime || !autosaveEnabled) {
      return;
    }

    const saveRuntimeResult = saveLocalRuntimeToStorage(window.localStorage, runtime);
    if (!saveRuntimeResult.ok) {
      setInfoMessage(saveRuntimeResult.error);
    }
  }, [autosaveEnabled, hasHydrated, runtime]);

  function onToggleAutosave(nextValue: boolean) {
    if (!nextValue) {
      const confirmed = window.confirm(
        'Si desactivas guardado local, cualquier refresh o reinicio perdera la partida actual. Continuar?'
      );
      if (!confirmed) {
        return;
      }
      clearLocalRuntimeFromStorage(window.localStorage);
      if (runtime) {
        const nextMatches = localMatches.filter((match) => match.id !== runtimeMatchId);
        persistLocalMatches(nextMatches);
      }
      setInfoMessage(t.notices.autosaveOff);
    } else {
      setInfoMessage(t.notices.autosaveOn);
      if (runtime) {
        const saveRuntimeResult = saveLocalRuntimeToStorage(window.localStorage, runtime);
        if (!saveRuntimeResult.ok) {
          setInfoMessage(saveRuntimeResult.error);
        }
      }
    }

    setAutosaveEnabled(nextValue);
    saveLocalPrefsToStorage(window.localStorage, { autosave_enabled: nextValue });
  }

  function selectFranchise(franchiseId: string) {
    setIsScratchMode(false);
    onSelectFranchise(franchiseId);
  }

  function selectMobileSource(franchiseId: string | null) {
    setIsScratchMode(franchiseId === null);
    switchSource(franchiseId);
  }

  function updateRosterCharacterName(characterId: string, name: string) {
    setRosterNameOverrides((previous) => {
      const next = { ...previous };
      if (name === characterName(characterId)) {
        delete next[characterId];
        return next;
      }

      next[characterId] = name;
      return next;
    });
  }

  function addRosterCharacter() {
    if (selectedCharacters.length >= MAX_ROSTER_SIZE) {
      return;
    }

    // A pending blank row already exists: keep it (the preview re-focuses it) instead of
    // silently swapping it for a new blank row, which looked like the button did nothing.
    if (newRosterCharacterId && (rosterNameOverrides[newRosterCharacterId] ?? '').trim() === '') {
      return;
    }

    const generatedId = createBrowserUuid() ?? `${Date.now()}`;
    const characterId = `custom-${generatedId.slice(0, 8)}`;
    // Prefill "Tributo N" so every click visibly adds a row; the preview selects the text so
    // typing replaces it (won A/B test hg-rage-click-fixes, 2026-12).
    const defaultName = nextDefaultRosterName(
      selectedCharacters.map((id) => rosterCharacterName(id)),
      t.roster.defaultName
    );
    setRosterNameOverrides((current) => ({
      ...current,
      [characterId]: defaultName
    }));
    setNewRosterCharacterId(characterId);
    setSelectedCharacters((previous) =>
      previous.length >= MAX_ROSTER_SIZE ? previous : [...previous, characterId]
    );
  }

  /** Returns the ids of the new tributes, in the same order as the names. */
  function addRosterNames(names: string[]): string[] {
    const entries = names.map((name, index) => {
      const generatedId = createBrowserUuid() ?? Math.random().toString(16).slice(2);
      return [`custom-${generatedId.slice(0, 8)}-${index}`, name] as const;
    });
    setRosterNameOverrides((current) => ({ ...current, ...Object.fromEntries(entries) }));
    setSelectedCharacters((previous) => [...previous, ...entries.map(([id]) => id)]);
    return entries.map(([id]) => id);
  }

  function fillRosterAtRandom(count: number) {
    const names = pickUnusedNames(
      RANDOM_ROSTER_NAMES,
      selectedCharacters.map(rosterCharacterName),
      count
    );
    return { names, characterIds: addRosterNames(names) };
  }

  function removeRosterCharacter(characterId: string) {
    setSelectedCharacters((previous) => previous.filter((id) => id !== characterId));
    setRosterNameOverrides((previous) => {
      const next = { ...previous };
      delete next[characterId];
      return next;
    });
    setNewRosterCharacterId((current) => (current === characterId ? null : current));
  }

  function clearNewRosterCharacter() {
    setNewRosterCharacterId(null);
  }

  function startRosterFromScratch() {
    setRosterNameOverrides({});
    setNewRosterCharacterId(null);
    setIsScratchMode(true);
    resetSelection();
  }

  function generateRandomRoster() {
    const names = [...RANDOM_ROSTER_NAMES].sort(() => Math.random() - 0.5).slice(0, RANDOM_ROSTER_SIZE);
    const timestamp = Date.now();
    const characterIds = names.map((_, index) => {
      const generatedId = createBrowserUuid() ?? `${timestamp}-${index}`;
      return `custom-${generatedId.slice(0, 8)}-${index}`;
    });

    setRosterNameOverrides(
      Object.fromEntries(characterIds.map((characterId, index) => [characterId, names[index]]))
    );
    setNewRosterCharacterId(null);
    setIsScratchMode(true);
    setSelectionFromRoster(characterIds);
    setSelectedCharacters(characterIds);
  }

  function resetRosterEdits() {
    setRosterNameOverrides({});
    setNewRosterCharacterId(null);
    setSelectedCharacters(originalRosterCharacterIds);
  }

  async function onStartMatch() {
    if (!setupCanStart) {
      if (isCatalogEmpty) {
        setInfoMessage(t.notices.emptyCatalog);
        return;
      }
      setInfoMessage(t.notices.invalidConfig);
      return;
    }

    setIsBusy(true);
    setInfoMessage(null);

    // The state updates of the fill arrive in the next render, so this start uses its result.
    const fill = randomNamesAtStart > 0 ? fillRosterAtRandom(randomNamesAtStart) : null;
    const rosterCharacterIds = [...selectedCharacters, ...(fill?.characterIds ?? [])];
    const participantNames = [...startParticipantNames, ...(fill?.names ?? [])];

    try {
      const createMatchPayload: CreateMatchRequest = {
        roster_character_ids: rosterCharacterIds,
        ...(hasRosterNameOverrides || fill ? { participant_names: participantNames } : {}),
        settings: {
          surprise_level: surpriseLevel,
          event_profile: eventProfile,
          simulation_speed: simulationSpeed,
          seed: null
        }
      };
      const createResponse = await requestJson<CreateMatchResponse>('/api/matches', {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify(createMatchPayload)
      });
      const matchId = createResponse.snapshot_envelope.snapshot.match.id;

      const startResponse = await requestJson<StartMatchResponse>(`/api/matches/${matchId}/start`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify(createResponse.snapshot_envelope)
      });

      const runtimeSnapshot = startResponse.snapshot_envelope.snapshot;
      const runtimeState = buildRuntimeFromSnapshot(runtimeSnapshot);

      setAutoplayReadyAt(Date.now() + FIRST_AUTOPLAY_DELAY_MS);
      setRuntime(runtimeState);
      if (autosaveEnabled) {
        const saveRuntimeResult = saveLocalRuntimeToStorage(window.localStorage, runtimeState);
        if (!saveRuntimeResult.ok) {
          setInfoMessage(saveRuntimeResult.error);
        }
      }
      setPlaybackSpeed(simulationSpeed);
      setFilterCharacterId('all');
      setFilterEventType('all');
      setLatestFeedEventId(null);

      const nowIso = new Date().toISOString();
      const newSummaryBase = createLocalMatchFromSetup(
        {
          roster_character_ids: rosterCharacterIds,
          seed: null,
          simulation_speed: simulationSpeed,
          event_profile: eventProfile,
          surprise_level: surpriseLevel
        },
        nowIso,
        matchId
      );

      const newSummary: LocalMatchSummary = {
        ...newSummaryBase,
        cycle_phase: runtimeSnapshot.match.cycle_phase,
        turn_number: runtimeSnapshot.match.turn_number,
        alive_count: countAlive(runtimeSnapshot.participants),
        updated_at: nowIso
      };

      if (autosaveEnabled) {
        const nextMatches = [newSummary, ...localMatches.filter((match) => match.id !== newSummary.id)];
        persistLocalMatches(nextMatches, {
          matchId,
          names: collectRosterNames(rosterCharacterIds, participantNames, characterName)
        });
      }
      captureProductEvent('match_started', {
        match_id: matchId,
        franchise:
          franchiseOptions.find((franchise) => franchise.franchise_id === selectedFranchiseId)
            ?.franchise_name ?? null,
        movie_count: selectedMovieIds.length,
        roster_size: rosterCharacterIds.length,
        event_profile: eventProfile,
        surprise_level: surpriseLevel,
        autosave_enabled: autosaveEnabled
      });
      moviesForSelectedFranchise
        .filter((movie) => selectedMovieIds.includes(movie.movie_id))
        .forEach((movie) => {
          captureProductEvent('match_movie_used', {
            match_id: matchId,
            movie: movie.movie_title,
            franchise:
              franchiseOptions.find((franchise) => franchise.franchise_id === selectedFranchiseId)
                ?.franchise_name ?? null
          });
        });
      selectedCharacters.forEach((characterId, index) => {
        const character = characterById.get(characterId);
        captureProductEvent('match_character_used', {
          match_id: matchId,
          character: startParticipantNames[index],
          movie: character?.movie_title ?? null,
          franchise:
            franchiseOptions.find((franchise) => franchise.franchise_id === selectedFranchiseId)
              ?.franchise_name ?? null
        });
      });
      router.replace(`/sessions/${matchId}`, { scroll: false });
      setInfoMessage(t.notices.started(shortId(matchId)));
    } catch (error) {
      hasFailedStartRef.current = true;
      const errorMessage = error instanceof Error ? error.message : 'No fue posible iniciar la simulación.';
      setInfoMessage(errorMessage);
      setPlaybackSpeed('pause');
    } finally {
      setIsBusy(false);
    }
  }

  const onOpenMatch = useCallback(async (matchId: string) => {
    const match = localMatches.find((item) => item.id === matchId);
    if (!match) {
      setInfoMessage(t.notices.matchNotFound);
      return;
    }

    applySetupFromMatch(match);
    setPlaybackSpeed(
      getLobbyStatus(match) === 'running' ? match.settings.simulation_speed : 'pause'
    );
    setIsBusy(true);
    const runtimeLoad = autosaveEnabled
      ? loadLocalRuntimeFromStorage(window.localStorage)
      : { runtime: null, error: null };

    try {
      if (!autosaveEnabled || !runtimeLoad.runtime) {
        throw new Error('no-runtime');
      }

      const loadedMatch = getRuntimeMatch(runtimeLoad.runtime.snapshot_envelope.snapshot);
      if (loadedMatch.id !== match.id) {
        throw new Error('id-mismatch');
      }

      const nextRuntime = buildRuntimeFromSnapshot(runtimeLoad.runtime.snapshot_envelope.snapshot);

      setRuntime(nextRuntime);
      setPlaybackSpeed(
        nextRuntime.snapshot_envelope.snapshot.match.phase === 'running'
          ? nextRuntime.snapshot_envelope.snapshot.settings.simulation_speed
          : 'pause'
      );
      setAutoplayReadyAt(
        nextRuntime.snapshot_envelope.snapshot.match.phase === 'running'
          ? Date.now() + FIRST_AUTOPLAY_DELAY_MS
          : null
      );
      if (autosaveEnabled) {
        const saveRuntimeResult = saveLocalRuntimeToStorage(window.localStorage, nextRuntime);
        if (!saveRuntimeResult.ok) {
          setInfoMessage(saveRuntimeResult.error);
        }
      }
      router.replace(`/sessions/${match.id}`, { scroll: false });
      setInfoMessage(t.notices.recovered(shortId(match.id)));
    } catch {
      const runtimeLoadMatchId = runtimeLoad.runtime
        ? getRuntimeMatch(runtimeLoad.runtime.snapshot_envelope.snapshot).id
        : null;
      const runtimeLoadSettings = runtimeLoad.runtime
        ? getRuntimeSettings(runtimeLoad.runtime.snapshot_envelope.snapshot)
        : null;
      const runtimeLoadPhase = runtimeLoad.runtime
        ? getRuntimeMatch(runtimeLoad.runtime.snapshot_envelope.snapshot).phase
        : null;
      if (autosaveEnabled && runtimeLoadMatchId === match.id) {
        setRuntime(runtimeLoad.runtime);
        setPlaybackSpeed(
          runtimeLoadPhase === 'running'
            ? runtimeLoadSettings?.simulation_speed ?? DEFAULT_SIMULATION_SPEED
            : 'pause'
        );
        setAutoplayReadyAt(
          runtimeLoadPhase === 'running' ? Date.now() + FIRST_AUTOPLAY_DELAY_MS : null
        );
        router.replace(`/sessions/${match.id}`, { scroll: false });
        setInfoMessage(t.notices.recovered(shortId(match.id)));
      } else {
        setRuntime(null);
        clearLocalRuntimeFromStorage(window.localStorage);
        setInfoMessage(t.notices.setupLoadedNoLive(shortId(match.id)));
      }
    } finally {
      setIsBusy(false);
    }
  }, [applySetupFromMatch, autosaveEnabled, localMatches, router, t]);

  useEffect(() => {
    setHasAutoResumed(false);
  }, [sessionMatchId]);

  // A/B test (PostHog experiment `hg-home-preset-roster`): the `test` variant opens the
  // setup with a ready-to-start roster. Only people on an untouched new-match setup are
  // enrolled, and the flag is read only then, so both variants count the same audience.
  const isSetupPristine =
    !isSessionView && !prefillMatchId && runtime === null && isScratchMode && selectedCharacters.length === 0;
  const isSetupPristineRef = useRef(isSetupPristine);
  isSetupPristineRef.current = isSetupPristine;
  const [hasCheckedPresetExperiment, setHasCheckedPresetExperiment] = useState(false);

  useEffect(() => {
    if (!hasHydrated || !hasLoadedLocalState || hasCheckedPresetExperiment || !isSetupPristine) {
      return;
    }

    setHasCheckedPresetExperiment(true);
    void getExperimentVariant(PRESET_ROSTER_EXPERIMENT_FLAG, () => isSetupPristineRef.current).then(
      (variant) => {
        if (variant === 'test' && isSetupPristineRef.current && presetFranchise(PRESET_ROSTER_FRANCHISE_ID)) {
          setIsScratchMode(false);
        }
      }
    );
  }, [hasCheckedPresetExperiment, hasHydrated, hasLoadedLocalState, isSetupPristine, presetFranchise]);

  useEffect(() => {
    setHasAutoPrefilled(false);
  }, [prefillMatchId]);

  useEffect(() => {
    if (!hasHydrated || !hasLoadedLocalState || !sessionMatchId || hasAutoResumed || isBusy) {
      return;
    }

    if (runtimeMatchId === sessionMatchId) {
      if (!infoMessage && runtime?.snapshot_envelope.snapshot.match.turn_number === 0 && runtime.feed.length === 0) {
        setInfoMessage(t.notices.started(shortId(sessionMatchId)));
      }
      setHasAutoResumed(true);
      return;
    }

    const targetMatch = localMatches.find((match) => match.id === sessionMatchId);
    if (!targetMatch) {
      setInfoMessage(t.notices.resumeNotFound(shortId(sessionMatchId)));
      setHasAutoResumed(true);
      return;
    }

    void onOpenMatch(targetMatch.id).finally(() => {
      setHasAutoResumed(true);
    });
  }, [
    t,
    hasAutoResumed,
    hasHydrated,
    hasLoadedLocalState,
    isBusy,
    localMatches,
    onOpenMatch,
    sessionMatchId,
    infoMessage,
    runtimeMatchId,
    runtime?.snapshot_envelope.snapshot.match.turn_number,
    runtime?.feed.length
  ]);

  useEffect(() => {
    if (
      !hasHydrated ||
      !hasLoadedLocalState ||
      !prefillMatchId ||
      hasAutoPrefilled ||
      isBusy ||
      isSessionView
    ) {
      return;
    }

    const sourceMatch = localMatches.find((match) => match.id === prefillMatchId);
    if (!sourceMatch) {
      setInfoMessage(t.notices.prefillNotFound(shortId(prefillMatchId)));
      setHasAutoPrefilled(true);
      return;
    }

    applySetupFromMatch(sourceMatch);
    setRuntime(null);
    setPlaybackSpeed(DEFAULT_SIMULATION_SPEED);
    setInfoMessage(t.notices.prefillDone(shortId(sourceMatch.id)));
    setHasAutoPrefilled(true);
  }, [
    t,
    applySetupFromMatch,
    hasAutoPrefilled,
    hasHydrated,
    hasLoadedLocalState,
    isBusy,
    localMatches,
    prefillMatchId,
    isSessionView
  ]);

  const onAdvanceStep = useCallback(async () => {
    if (!runtime || runtimePhase !== 'running' || isBusy) {
      return;
    }

    const currentMatch = runtime.snapshot_envelope.snapshot.match;
    const currentSettings = runtime.snapshot_envelope.snapshot.settings;

    setIsBusy(true);

    try {
      const advance = await requestJson<AdvanceTurnResponse>(
        `/api/matches/${currentMatch.id}/turns/advance`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json'
          },
          body: JSON.stringify(runtime.snapshot_envelope)
        }
      );
      const nextSnapshot = advance.snapshot_envelope.snapshot;
      const event = feedFromAdvance(advance, nextSnapshot.participants);
      const nextFeed = [event, ...runtime.feed].slice(0, 100);

      const nextRuntime = {
        ...buildRuntimeFromSnapshot(nextSnapshot, advance.winner_id),
        feed: nextFeed
      };

      setRuntime(nextRuntime);
      if (autosaveEnabled) {
        const saveRuntimeResult = saveLocalRuntimeToStorage(window.localStorage, nextRuntime);
        if (!saveRuntimeResult.ok) {
          setInfoMessage(saveRuntimeResult.error);
        }
      }
      setLatestFeedEventId(event.id);

      const summary = localMatches.find((match) => match.id === currentMatch.id);
      if (autosaveEnabled && summary) {
        const nowIso = new Date().toISOString();
        const updatedSummary: LocalMatchSummary = {
          ...summary,
          cycle_phase: nextSnapshot.match.cycle_phase,
          turn_number: nextSnapshot.match.turn_number,
          alive_count: countAlive(nextSnapshot.participants),
          updated_at: nowIso
        };
        const nextMatches = [
          updatedSummary,
          ...localMatches.filter((match) => match.id !== updatedSummary.id)
        ];
        persistLocalMatches(nextMatches);
      }

      if (advance.finished) {
        setPlaybackSpeed('pause');
        const winnerCharacterId =
          nextSnapshot.participants.find((participant) => participant.id === advance.winner_id)?.character_id ??
          null;
        captureProductEvent('match_finished', {
          match_id: currentMatch.id,
          winner: winnerCharacterId ? displayCharacterName(winnerCharacterId) : null,
          winner_movie: winnerCharacterId
            ? characterById.get(winnerCharacterId)?.movie_title ?? null
            : null,
          franchise:
            franchiseOptions.find((franchise) => franchise.franchise_id === selectedFranchiseId)
              ?.franchise_name ?? null,
          roster_size: nextSnapshot.participants.length,
          turn_count: nextSnapshot.match.turn_number,
          simulation_speed: currentMatch.phase === 'running'
            ? currentSettings.simulation_speed
            : DEFAULT_SIMULATION_SPEED
        });
        setInfoMessage(
          winnerCharacterId
            ? t.notices.finishedWinner(displayCharacterName(winnerCharacterId))
            : t.notices.finished
        );
      }
    } catch (error) {
      const rawMessage = error instanceof Error ? error.message : 'No fue posible avanzar la simulación.';
      const failureKind = classifyAdvanceFailure(rawMessage);
      setPlaybackSpeed('pause');
      if (failureKind === 'SESSION_LOST') {
        const summary = localMatches.find((match) => match.id === currentMatch.id);
        if (summary) {
          applySetupFromMatch(summary);
        }
        setRuntime(null);
        clearLocalRuntimeFromStorage(window.localStorage);
      }
      setInfoMessage(recoveryMessageForAdvanceFailure(failureKind, shortId(currentMatch.id)));
    } finally {
      setIsBusy(false);
    }
  }, [
    t,
    applySetupFromMatch,
    autosaveEnabled,
    characterById,
    displayCharacterName,
    franchiseOptions,
    isBusy,
    localMatches,
    persistLocalMatches,
    runtime,
    runtimePhase,
    selectedFranchiseId
  ]);

  useEffect(() => {
    if (
      !runtime ||
      runtimePhase !== 'running' ||
      playbackSpeed === 'pause' ||
      isBusy ||
      autoplayReadyAt === null
    ) {
      return;
    }

    const remainingInitialDelayMs = autoplayReadyAt ? autoplayReadyAt - Date.now() : 0;
    const timeoutId = window.setTimeout(() => {
      void onAdvanceStep();
    }, Math.max(SPEED_INTERVAL_MS[playbackSpeed], remainingInitialDelayMs));

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [autoplayReadyAt, isBusy, onAdvanceStep, playbackSpeed, runtime, runtimePhase]);

  async function onShareSnapshot() {
    if (!runtime) {
      setInfoMessage(t.notices.shareNeedsMatch);
      return;
    }
    const { match } = runtime.snapshot_envelope.snapshot;

    const shareText = t.notices.shareText(
      shortId(match.id),
      match.turn_number,
      t.labels.phase[match.cycle_phase],
      countAlive(runtimeParticipants)
    );

    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
        setInfoMessage(t.notices.clipboardUnavailable);
        return;
      }

      await navigator.clipboard.writeText(shareText);
      setInfoMessage(t.notices.shareCopied);
    } catch {
      setInfoMessage(t.notices.shareFailed);
    }
  }

  function onSaveSnapshot() {
    if (!runtime) {
      setInfoMessage(t.notices.saveNoMatch);
      return;
    }
    if (!autosaveEnabled) {
      setInfoMessage(t.notices.saveAutosaveOff);
      return;
    }
    const { match, settings } = runtime.snapshot_envelope.snapshot;

    const existing = localMatches.find((item) => item.id === match.id);
    const nowIso = new Date().toISOString();
    const summary: LocalMatchSummary = {
      id: match.id,
      created_at: existing?.created_at ?? nowIso,
      updated_at: nowIso,
      roster_character_ids: runtimeParticipants.map((participant) => participant.character_id),
      cycle_phase: match.cycle_phase,
      turn_number: match.turn_number,
      alive_count: countAlive(runtimeParticipants),
      total_participants: runtimeParticipants.length,
      settings
    };

    const nextMatches = [summary, ...localMatches.filter((match) => match.id !== summary.id)];
    persistLocalMatches(nextMatches, {
      matchId: summary.id,
      names: collectRosterNames(
        summary.roster_character_ids,
        runtimeParticipants.map((participant) => participant.display_name),
        characterName
      )
    });
    const saveRuntimeResult = saveLocalRuntimeToStorage(window.localStorage, runtime);
    if (!saveRuntimeResult.ok) {
      setInfoMessage(saveRuntimeResult.error);
      return;
    }
    setInfoMessage(t.notices.saved(shortId(summary.id)));
  }

  function onReturnToNewSetup(): void {
    const startedAt = Date.now();
    window.sessionStorage.setItem(
      TRANSITION_STORAGE_KEY,
      JSON.stringify({ direction: 'match_to_lobby', startedAt })
    );
    setTransitionOverlay({
      direction: 'match_to_lobby',
      showLongWait: false,
      isExiting: false
    });

    window.setTimeout(() => {
      setTransitionOverlay((current) => {
        if (!current || current.direction !== 'match_to_lobby' || current.isExiting) {
          return current;
        }

        return { ...current, showLongWait: true };
      });
    }, TRANSITION_LONG_WAIT_MS);
  }

  const setupSteps = [
    {
      id: 'franchise',
      label: isScratchMode ? t.setup.stepScratch : t.setup.stepFranchise,
      detail: isScratchMode
        ? t.setup.stepScratchDetail
        : selectedFranchiseId
          ? t.setup.stepFranchiseReady
          : t.setup.stepFranchisePending,
      isComplete: isScratchMode || Boolean(selectedFranchiseId)
    },
    {
      id: 'movies',
      label: t.setup.stepMovies,
      detail: isScratchMode
        ? t.setup.stepMoviesNotApplicable
        : selectedMovieIds.length > 0
          ? t.setup.stepMoviesReady
          : t.setup.stepMoviesPending,
      isComplete: isScratchMode || selectedMovieIds.length > 0
    },
    {
      id: 'roster',
      label: t.setup.stepRoster,
      detail:
        randomNamesAtStart > 0
          ? t.composer.countWithRandom(selectedCharacters.length, randomNamesAtStart)
          : selectedCharacters.length >= MAX_ROSTER_SIZE
            ? t.composer.countOfMax(selectedCharacters.length, MAX_ROSTER_SIZE)
            : t.setup.selectedCharacters(selectedCharacters.length),
      isComplete: selectedCharacters.length <= MAX_ROSTER_SIZE
    }
  ];

  return (
    <main
      className="min-h-screen bg-background px-3 pb-9 pt-4 text-foreground transition-colors sm:px-6 sm:pt-7"
      aria-busy={isTransitioning}
    >
      <div className="mx-auto grid max-w-[1180px] gap-5">
        <header className="grid transition-colors md:border-b md:pb-7">
          <h1 className="m-0 text-xl font-extrabold leading-tight tracking-[-0.03em] text-foreground">
            {runtime ? t.home.h1Runtime : t.home.h1Setup}
          </h1>
          {!runtime ? (
            <span className="mt-3 text-base leading-6 text-muted-foreground max-md:hidden">
              {t.home.intro}
            </span>
          ) : null}
        </header>

        {runtime ? (
          <section className="grid gap-4">
            <div
              className={cn(
                'dark-panel grid gap-4 rounded-xl border px-6 py-[22px] text-foreground md:grid-cols-[minmax(0,1fr)_auto] md:items-center',
                matchRunState === 'finished'
                  ? 'border-[#262b3b] bg-[#14171f]'
                  : matchRunState === 'paused'
                    ? 'border-[#5f4a18] bg-[#211b0f]'
                    : 'border-[#164e3f] bg-[#10231d]'
              )}
            >
              <div className="grid gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant="secondary"
                    className={cn(
                      'w-fit',
                      matchRunState === 'finished'
                        ? 'bg-[rgba(139,148,173,0.18)] text-[#eaecf3]'
                        : matchRunState === 'paused'
                          ? 'bg-[rgba(251,191,36,0.15)] text-[#fbbf24]'
                          : 'bg-[rgba(110,231,183,0.15)] text-[#6ee7b7]'
                    )}
                  >
                    {matchRunLabel}
                  </Badge>
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                    <span data-testid="kpi-turn">
                      {t.runtime.turn} <strong className="text-foreground">{currentTurn}</strong>
                    </span>{' '}
                    |{' '}
                    <span data-testid="kpi-alive">
                      {t.runtime.alive} <strong className="text-foreground">{aliveCount}</strong>
                    </span>{' '}
                    |{' '}
                    <span data-testid="kpi-eliminated">
                      {t.runtime.eliminated} <strong className="text-foreground">{eliminatedCount}</strong>
                    </span>{' '}
                    {/* On phones it would wrap alone; the playback buttons show the speed. */}
                    <span className="max-md:hidden">
                      |{' '}
                      <span data-testid="kpi-speed">
                        {t.runtime.pace}{' '}
                        <strong className="text-foreground">{matchRunSpeedLabel}</strong>
                      </span>
                    </span>
                  </span>
                </div>

                <ol className="m-0 grid list-none gap-3 p-0 md:grid-cols-3">
                  <li className="flex gap-3">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#6ee7b7] font-mono text-[11px] font-bold text-[#0c0e14]">
                      1
                    </span>
                    <span className="grid gap-0.5">
                      <strong className="text-sm text-foreground">
                        {t.runtime.currentPhase} <span className="text-primary">{currentPhaseLabel}</span>
                      </strong>
                      <span className="text-sm text-muted-foreground">
                        {currentPhaseDetail}
                      </span>
                    </span>
                  </li>
                  <li className="flex gap-3">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#6ee7b7] font-mono text-[11px] font-bold text-[#0c0e14]">
                      2
                    </span>
                    <span className="grid min-w-0 flex-1 gap-1">
                      <strong className="text-sm text-foreground">
                        {t.runtime.tension} {Math.round(tensionValue)}%
                      </strong>
                      <Progress
                        className="h-2.5 overflow-hidden rounded-full border bg-secondary"
                        role="progressbar"
                        aria-label={t.runtime.tensionAria}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(Math.min(100, tensionValue))}
                        value={tensionValue}
                      />
                    </span>
                  </li>
                  <li className="flex gap-3">
                    <span
                      className={cn(
                        'grid size-6 shrink-0 place-items-center rounded-full font-mono text-[11px] font-bold',
                        autosaveEnabled
                          ? 'bg-[#6ee7b7] text-[#0c0e14]'
                          : 'bg-[rgba(251,191,36,0.18)] text-[#fbbf24]'
                      )}
                    >
                      3
                    </span>
                    <span className="grid gap-1">
                      <label className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                        <Switch
                          data-analytics-control="autosave"
                          checked={autosaveEnabled}
                          onCheckedChange={onToggleAutosave}
                        />
                        {t.runtime.autosave}
                      </label>
                      <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                        {t.runtime.session} <strong className="text-foreground">{currentSessionSizeLabel}</strong>{' '}
                        <Badge variant={sessionToneBadgeVariant(currentSessionSizeTone)}>
                          {currentSessionSizeTone === 'critical'
                            ? t.runtime.sizeCritical
                            : currentSessionSizeTone === 'high'
                              ? t.runtime.sizeHigh
                              : 'OK'}
                        </Badge>
                      </span>
                    </span>
                  </li>
                </ol>

                {!autosaveEnabled ? (
                  <p className="m-0 font-bold text-destructive">
                    {t.runtime.autosaveOff}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-2 md:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  onClick={onSaveSnapshot}
                  disabled={isBusy || !autosaveEnabled}
                  aria-label={t.runtime.saveSnapshot}
                  title={t.runtime.saveSnapshot}
                >
                  <Save aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  onClick={() => {
                    void onShareSnapshot();
                  }}
                  aria-label={t.runtime.shareSnapshot}
                  title={t.runtime.shareSnapshot}
                >
                  <Share2 aria-hidden="true" />
                </Button>
                <Link
                  className={cn(buttonVariants({ variant: 'outline' }))}
                  href={localeHomePath(locale)}
                  onClick={onReturnToNewSetup}
                >
                  {t.runtime.newMatch}
                </Link>
              </div>
            </div>
          </section>
        ) : null}

        <div className="grid gap-5">
          {!runtime && !isSessionView ? (
            <>
              {!isCatalogEmpty ? (
                <MobileComposer
                  isReady={isSetupReady}
                  franchises={franchiseOptions}
                  selectedFranchiseId={selectedFranchiseId}
                  onSelectSource={selectMobileSource}
                  movies={moviesForSelectedFranchise}
                  selectedMovieIds={selectedMovieIds}
                  onToggleMovie={toggleMovie}
                  characterIds={selectedCharacters}
                  characterName={rosterCharacterName}
                  onAddNames={addRosterNames}
                  onRename={updateRosterCharacterName}
                  onRemove={removeRosterCharacter}
                  onFillRandom={fillRosterAtRandom}
                  hasRosterChanges={hasRosterChanges}
                  onReset={resetRosterEdits}
                  canStart={setupCanStart}
                  isBusy={isBusy}
                  onStart={() => {
                    void onStartMatch();
                  }}
                />
              ) : null}
              <div
                className={cn(
                  'max-md:hidden',
                  'dark-panel grid gap-4 rounded-xl border px-6 py-[22px] text-foreground md:grid-cols-[minmax(0,1fr)_auto] md:items-center',
                  setupCanStart
                    ? 'border-[#164e3f] bg-[#10231d]'
                    : 'border-[#5f4a18] bg-[#211b0f]'
                )}
              >
                <div className="grid gap-3">
                  <ol className="m-0 grid list-none gap-2 p-0 md:grid-cols-3">
                    {setupSteps.map((step, index) => (
                      <li key={step.id} className="flex gap-3">
                        <span
                          className={cn(
                            'grid size-6 shrink-0 place-items-center rounded-full font-mono text-[11px] font-bold',
                            step.isComplete
                              ? 'bg-[#6ee7b7] text-[#0c0e14]'
                              : 'bg-[rgba(251,191,36,0.18)] text-[#fbbf24]'
                          )}
                        >
                          {index + 1}
                        </span>
                        <span className="grid gap-0.5">
                          <strong className="text-sm text-foreground">{step.label}</strong>
                          <span className="text-sm text-muted-foreground">{step.detail}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="flex flex-wrap gap-2 md:justify-end">
                  <Button
                    type="button"
                    aria-label={t.setup.startAria}
                    disabled={!setupCanStart || isBusy}
                    onClick={() => {
                      void onStartMatch();
                    }}
                  >
                    {t.setup.start}
                  </Button>
                </div>
              </div>

              <section className="grid gap-6">
                <div className="grid gap-3 max-md:hidden">
                  <h2 className="m-0 flex items-baseline gap-3 font-sans text-[22px] font-bold leading-tight tracking-normal text-foreground">
                    <span className="font-mono text-xs font-bold text-muted-foreground">
                      01
                    </span>
                    <span>{t.setup.title}</span>
                  </h2>
                </div>

                <div className={setupGridClassName}>
                  {isCatalogEmpty ? (
                    <div className="rounded-xl border bg-card p-4">
                      <p>{t.setup.emptyCatalog}</p>
                      <Button
                        type="button"
                        onClick={() => {
                          setCatalogResult(
                            normalizeCatalogWithObservability(
                              DEFAULT_FRANCHISE_CATALOG_SOURCE,
                              'default_catalog_retry'
                            )
                          );
                        }}
                      >
                        {t.setup.retryCatalog}
                      </Button>
                    </div>
                  ) : (
                    <div className="grid gap-3 max-md:hidden md:grid-cols-[minmax(260px,1fr)_minmax(0,1.4fr)] md:items-start">
                      <CatalogSelection
                        franchiseOptions={franchiseOptions}
                        selectedFranchiseId={selectedFranchiseId}
                        isScratchMode={isScratchMode}
                        onSelectFranchise={selectFranchise}
                        moviesForSelectedFranchise={moviesForSelectedFranchise}
                        selectedMovieIds={selectedMovieIds}
                        toggleMovie={toggleMovie}
                        startFromScratch={startRosterFromScratch}
                        generateRandomRoster={generateRandomRoster}
                      />
                      <RosterPreview
                        hasEmptySelectionState={hasEmptySelectionState}
                        setupRosterPreview={setupRosterPreview}
                        selectableCharacters={selectableCharacters}
                        selectedCharacters={selectedCharacters}
                        toggleCharacter={toggleCharacter}
                        toggleAllCharacters={toggleAllCharacters}
                        characterName={characterName}
                        rosterCharacterName={rosterCharacterName}
                        updateRosterCharacterName={updateRosterCharacterName}
                        addRosterCharacter={addRosterCharacter}
                        removeRosterCharacter={removeRosterCharacter}
                        newRosterCharacterId={newRosterCharacterId}
                        clearNewRosterCharacter={clearNewRosterCharacter}
                        hasRosterChanges={hasRosterChanges}
                        resetRosterEdits={resetRosterEdits}
                      />
                    </div>
                  )}

                <div
                  className={cn('grid gap-4', showAdvanced && 'rounded-xl border bg-card px-6 py-[22px]')}
                >
                  <Button
                    variant="outline"
                    type="button"
                    className="justify-self-start"
                    aria-expanded={showAdvanced}
                    onClick={() => setShowAdvanced((current) => !current)}
                  >
                    {showAdvanced ? t.setup.hideAdvanced : t.setup.showAdvanced}
                  </Button>

                  {showAdvanced ? (
                    <div className="grid gap-3 md:grid-cols-2">
                      <Label className="grid gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                        {t.setup.eventProfile}
                        <Select
                          data-analytics-control="event_profile"
                          value={eventProfile}
                          onChange={(event) =>
                            setEventProfile(event.target.value as 'balanced' | 'aggressive' | 'chaotic')
                          }
                        >
                          <option value="balanced">Balanced</option>
                          <option value="aggressive">Aggressive</option>
                          <option value="chaotic">Chaotic</option>
                        </Select>
                      </Label>

                      <Label className="grid gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                        {t.setup.surpriseLevel}
                        <Select
                          data-analytics-control="surprise_level"
                          value={surpriseLevel}
                          onChange={(event) =>
                            setSurpriseLevel(event.target.value as 'low' | 'normal' | 'high')
                          }
                        >
                          <option value="low">Low</option>
                          <option value="normal">Normal</option>
                          <option value="high">High</option>
                        </Select>
                      </Label>
                    </div>
                  ) : null}
                </div>
                </div>
              </section>
            </>
          ) : null}

          {runtime ? (
            <section className="grid gap-6">
              <div className="grid gap-3">
                <h2 className="m-0 flex items-baseline gap-3 font-sans text-[22px] font-bold leading-tight tracking-normal text-foreground">
                  <span className="font-mono text-xs font-bold text-muted-foreground">
                    01
                  </span>
                  <span>{matchRunState === 'finished' ? t.runtime.finished : t.runtime.inProgress}</span>
                </h2>
              </div>

              <div className="grid gap-[14px] lg:grid-cols-[minmax(0,1fr)_minmax(280px,340px)] lg:items-start">
              <article className={cardClassName}>
                <h2 className={cardTitleClassName}>Feed narrativo</h2>
                <p className={cardHintClassName}>
                  Cada evento resume quién, qué y su impacto directo en 1-2 líneas.
                </p>

              {runtimeMatch?.phase === 'running' ? (
                <div className="grid grid-cols-2 gap-2 md:flex md:flex-wrap" aria-label={t.notices.playbackControls}>
                  <button
                    type="button"
                    aria-label={t.notices.pause}
                    title={t.notices.pause}
                    className={cn(
                      speedButtonClassName,
                      playbackSpeed === 'pause' && activeSpeedButtonClassName
                    )}
                    onClick={() => setPlaybackSpeed('pause')}
                  >
                    <Pause aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={t.notices.playAt('1x')}
                    title={t.notices.playAt('1x')}
                    className={cn(
                      speedButtonClassName,
                      playbackSpeed === '1x' && activeSpeedButtonClassName
                    )}
                    onClick={() => {
                      setSimulationSpeed('1x');
                      setPlaybackSpeed('1x');
                    }}
                  >
                    <Play aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={t.notices.playAt('2x')}
                    title={t.notices.playAt('2x')}
                    className={cn(
                      speedButtonClassName,
                      playbackSpeed === '2x' && activeSpeedButtonClassName
                    )}
                    onClick={() => {
                      setSimulationSpeed('2x');
                      setPlaybackSpeed('2x');
                    }}
                  >
                    <span aria-hidden="true" className="font-extrabold leading-none">
                      &gt;&gt;
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={t.notices.playAt('4x')}
                    title={t.notices.playAt('4x')}
                    className={cn(
                      speedButtonClassName,
                      playbackSpeed === '4x' && activeSpeedButtonClassName
                    )}
                    onClick={() => {
                      setSimulationSpeed('4x');
                      setPlaybackSpeed('4x');
                    }}
                  >
                    <span aria-hidden="true" className="font-extrabold leading-none">
                      &gt;&gt;&gt;
                    </span>
                  </button>
                </div>
              ) : null}

              <div className="mb-5 mt-4 grid gap-3 md:grid-cols-[repeat(2,minmax(0,1fr))]">
                <label className={controlLabelClassName}>
                  {t.runtime.filterCharacter}
                  <select
                    className={selectClassName}
                    value={filterCharacterId}
                    onChange={(event) => setFilterCharacterId(event.target.value)}
                  >
                    <option value="all">{t.runtime.all}</option>
                    {characterFilterOptions.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className={controlLabelClassName}>
                  {t.runtime.filterType}
                  <select
                    className={selectClassName}
                    value={filterEventType}
                    onChange={(event) =>
                      setFilterEventType(event.target.value as 'all' | EventType)
                    }
                  >
                    <option value="all">{t.runtime.all}</option>
                    {(Object.keys(EVENT_TYPE_LABEL) as EventType[]).map((eventType) => (
                      <option key={eventType} value={eventType}>
                        {t.labels.eventType[eventType]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {filteredFeed.length === 0 ? (
                <p>
                  {runtime
                    ? t.runtime.noMatchingEvents
                    : t.runtime.startToSeeFeed}
                </p>
              ) : (
                <ul className="m-0 grid list-none gap-2.5 p-0" data-testid="feed-list">
                  {filteredFeed.map((event) => {
                    const typeStyle = eventTypeStyle[event.type];

                    return (
                      <li
                        key={event.id}
                        data-testid="feed-item"
                        className={cn(
                          'rounded-lg border px-3 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]',
                          typeStyle.item,
                          latestFeedEventId === event.id && 'animate-in fade-in slide-in-from-top-2 duration-500'
                        )}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <p className="m-0 text-[0.82rem] text-muted-foreground">
                            {t.runtime.turn} {event.turn_number} · {t.labels.phase[event.phase]}
                          </p>
                          <span
                            className={cn(
                              'shrink-0 rounded-md border px-2.5 py-1 font-mono text-[0.72rem] font-extrabold uppercase leading-none tracking-normal',
                              typeStyle.label
                            )}
                          >
                            {t.labels.eventType[event.type]}
                          </span>
                        </div>
                        <p className="mb-1 mt-2 font-bold">
                          {displayEventText(event.headline, event.character_ids)}
                        </p>
                        <p className="m-0 text-muted-foreground">
                          {displayEventText(
                            event.impact,
                            event.eliminated_character_ids ?? event.character_ids
                          )}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {event.character_ids.length === 0 ? (
                            <span className={tagClassName}>{t.runtime.noTraceableParticipants}</span>
                          ) : (
                            event.character_ids.map((characterId) => {
                              const tone = participantEventTone(event, characterId);

                              return (
                                <span
                                  key={`${event.id}-${characterId}`}
                                  className={cn(tagClassName, participantEventTagClassName[tone])}
                                >
                                  {displayCharacterName(characterId)}
                                </span>
                              );
                            })
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              </article>

              <aside className="grid content-start gap-[14px]">
                <section className={cardClassName}>
                  <h3 className="mb-3 mt-0 font-mono text-[0.78rem] font-semibold uppercase leading-none tracking-[0.12em] text-muted-foreground">
                    {t.runtime.participants}
                  </h3>
                  <ul className="m-0 grid list-none gap-2 p-0">
                    {participantStatusList.map((participant) => {
                        const statusClassName =
                          participant.status === 'alive'
                            ? 'text-[color:var(--positive)]'
                            : participant.status === 'injured'
                              ? 'text-[color:color-mix(in_srgb,#f59e0b_50%,var(--ink))]'
                              : 'text-[color:var(--danger)]';

                        return (
                          <li
                            key={participant.id}
                            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md bg-secondary px-3 py-2.5 font-mono text-[0.86rem]"
                          >
                            <span className="truncate font-semibold text-foreground">
                              {displayCharacterName(participant.character_id)}
                            </span>
                            <span className={cn('text-right font-semibold', statusClassName)}>
                              {t.labels.participantStatus[participant.status]} · {participant.current_health}
                            </span>
                          </li>
                        );
                      })}
                  </ul>
                </section>

                <section className={cardClassName}>
                  <h3 className={cardTitleClassName}>{t.runtime.relations}</h3>
                  <ul className="m-0 grid list-none overflow-hidden rounded-xl border p-0">
                    {relationHighlights.length === 0 ? (
                      <li className="rounded-[10px] border bg-card px-2.5 py-2">{t.runtime.noRelations}</li>
                    ) : (
                      relationHighlights.map((relation) => (
                        <li key={`${relation.pair[0]}-${relation.pair[1]}`} className="rounded-[10px] border bg-card px-2.5 py-2">
                          <strong>
                            {displayCharacterName(relation.pair[0])} · {displayCharacterName(relation.pair[1])}
                          </strong>
                          <div
                            className={
                              relation.score >= 0 ? 'text-[color:var(--positive)]' : 'text-[color:var(--danger)]'
                            }
                          >
                            {t.labels.relation[relationToneKey(relation.score)]}
                          </div>
                        </li>
                      ))
                    )}
                  </ul>
                </section>

              </aside>
              </div>
            </section>
          ) : null}
        </div>

        {infoMessage ? (
          // Fixed to the viewport: at the end of a long page (runtime on mobile) the notice was
          // off-screen, so buttons like "Guardar snapshot" looked like they did nothing.
          <div
            role="status"
            aria-live="polite"
            className={cn(
              'fixed inset-x-3 bottom-4 z-50 mx-auto flex max-w-md items-start gap-3 rounded-lg border bg-card px-4 py-3 text-sm font-semibold text-foreground shadow-lg',
              // The mobile setup dock takes the bottom of the screen.
              !runtime && 'max-md:bottom-auto max-md:top-3'
            )}
          >
            <p className="m-0 flex-1" data-testid="info-message">
              {infoMessage}
            </p>
            <button
              type="button"
              className="text-muted-foreground hover:text-foreground"
              aria-label={t.notices.dismiss}
              onClick={() => setInfoMessage(null)}
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {!runtime ? (
          <section className="mt-5 border-t pt-8" aria-labelledby="faq-title">
            <p className="mb-8 mt-0 text-base leading-6 text-muted-foreground md:hidden">{t.home.intro}</p>
            <div>
              <p className="mb-2 font-mono text-[0.78rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                {t.home.faqEyebrow}
              </p>
              <h2 id="faq-title" className="m-0 text-3xl font-bold tracking-[-0.025em]">
                {t.home.faqTitle}
              </h2>
              <p className="mb-6 mt-2 leading-6 text-muted-foreground">
                {t.home.faqIntro}
              </p>
            </div>
            <div className="grid gap-3">
              {homeFaq.map(({ question, answer }) => (
                <details key={question} className="group rounded-xl border bg-card px-5 py-4">
                  <summary className="cursor-pointer list-none pr-6 font-semibold marker:hidden">
                    {question}
                  </summary>
                  <p className="mb-0 mt-3 leading-6 text-muted-foreground">{answer}</p>
                </details>
              ))}
            </div>
          </section>
        ) : null}
      </div>
      {transitionOverlay ? (
        <div
          className={cn(
            'fixed inset-0 z-[120] grid place-items-center bg-foreground/70 transition-opacity duration-200',
            transitionOverlay.isExiting ? 'opacity-0' : 'opacity-100'
          )}
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          <div className="w-[min(90vw,420px)] rounded-xl border bg-card px-5 py-5 text-center shadow-2xl">
            <div
              className="mx-auto mb-3 size-[46px] animate-spin rounded-full border-4 border-border/55 border-t-primary"
              aria-hidden="true"
            />
            <p className="m-0 text-lg font-bold text-foreground">
              {transitionOverlay.direction === 'match_to_lobby'
                ? t.runtime.returningToSetup
                : t.runtime.preparingArena}
            </p>
            <p className="mt-2 text-muted-foreground">
              {transitionOverlay.showLongWait
                ? t.runtime.longWait
                : t.runtime.syncing}
            </p>
          </div>
        </div>
      ) : null}
    </main>
  );
}
