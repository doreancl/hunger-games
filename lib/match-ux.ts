import type { LocalMatchSummary } from '@/lib/local-matches';
import type { FranchiseCharacter } from '@/lib/domain/types';

export type LobbyStatus = 'setup' | 'running' | 'finished';
export type MatchEditorMode = 'new' | 'resume' | 'prefill';

export function shortId(value: string): string {
  return value.slice(0, 8);
}

export function phaseLabel(phase: LocalMatchSummary['cycle_phase']): string {
  const labels: Record<LocalMatchSummary['cycle_phase'], string> = {
    setup: 'Setup',
    bloodbath: 'Bloodbath',
    day: 'Dia',
    night: 'Noche',
    finale: 'Finale',
    god_mode: 'Intervencion'
  };

  return labels[phase];
}

export function dateLabel(iso: string, dateLocale = 'es-ES'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  return new Intl.DateTimeFormat(dateLocale, {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date);
}

export function getLobbyStatus(match: LocalMatchSummary): LobbyStatus {
  if (match.turn_number === 0 && match.cycle_phase === 'setup') {
    return 'setup';
  }

  if (match.alive_count <= 1 || match.cycle_phase === 'finale') {
    return 'finished';
  }

  return 'running';
}

export function statusLabel(status: LobbyStatus): string {
  if (status === 'setup') {
    return 'Setup';
  }

  if (status === 'finished') {
    return 'Finalizada';
  }

  return 'En curso';
}

export function statusPriority(status: LobbyStatus): number {
  if (status === 'running') {
    return 0;
  }
  if (status === 'setup') {
    return 1;
  }
  return 2;
}

export function sortByUpdatedAt(matches: LocalMatchSummary[]): LocalMatchSummary[] {
  return [...matches].sort((left, right) => Date.parse(right.updated_at) - Date.parse(left.updated_at));
}

export function quickAccessMatches(matches: LocalMatchSummary[], limit = 6): LocalMatchSummary[] {
  return matches.slice(0, limit);
}

export function filterAndSortMatches(
  matches: LocalMatchSummary[],
  searchTerm: string,
  statusFilter: 'all' | LobbyStatus
): LocalMatchSummary[] {
  const normalizedSearch = searchTerm.trim().toLowerCase();

  return matches
    .filter((match) => {
      const status = getLobbyStatus(match);
      const matchesStatus = statusFilter === 'all' || statusFilter === status;

      if (!matchesStatus) {
        return false;
      }

      if (normalizedSearch === '') {
        return true;
      }

      const searchable = `${match.id} ${shortId(match.id)} ${match.settings.seed ?? ''}`.toLowerCase();
      return searchable.includes(normalizedSearch);
    })
    .sort((left, right) => {
      const statusOrder = statusPriority(getLobbyStatus(left)) - statusPriority(getLobbyStatus(right));
      if (statusOrder !== 0) {
        return statusOrder;
      }

      return Date.parse(right.updated_at) - Date.parse(left.updated_at);
    });
}

export function parseMatchNavigationQuery(search: string): {
  resumeMatchId: string | null;
  prefillMatchId: string | null;
} {
  const params = new URLSearchParams(search);
  return {
    resumeMatchId: params.get('resume'),
    prefillMatchId: params.get('prefill')
  };
}

export function resolveMatchEditorMode(args: {
  resumeMatchId: string | null;
  prefillMatchId: string | null;
}): MatchEditorMode {
  if (args.resumeMatchId) {
    return 'resume';
  }

  if (args.prefillMatchId) {
    return 'prefill';
  }

  return 'new';
}

export function buildMatchNavigationSearch(args: {
  resumeMatchId?: string | null;
  prefillMatchId?: string | null;
}): string {
  const params = new URLSearchParams();

  if (args.resumeMatchId) {
    params.set('resume', args.resumeMatchId);
  } else if (args.prefillMatchId) {
    params.set('prefill', args.prefillMatchId);
  }

  const query = params.toString();
  return query === '' ? '' : `?${query}`;
}

export function pruneSelectedCharacters(
  selectedCharacters: string[],
  selectableCharacterIds: Set<string>
): string[] {
  return selectedCharacters.filter((characterId) => selectableCharacterIds.has(characterId));
}

export function getSetupRosterPreview(args: {
  hasCatalogSelection: boolean;
  selectedCharacterIds: string[];
  selectableCharacterIds: string[];
}): { mode: 'empty' | 'catalog' | 'fallback'; characterIds: string[] } {
  if (args.hasCatalogSelection) {
    if (args.selectableCharacterIds.length === 0) {
      return {
        mode: 'empty',
        characterIds: []
      };
    }

    return {
      mode: 'catalog',
      characterIds: args.selectableCharacterIds
    };
  }

  if (args.selectedCharacterIds.length === 0) {
    return {
      mode: 'empty',
      characterIds: []
    };
  }

  return {
    mode: 'fallback',
    characterIds: args.selectedCharacterIds
  };
}

export function deriveCatalogSelectionFromRoster(
  rosterCharacterIds: string[],
  catalogCharacters: FranchiseCharacter[]
): {
  selectedFranchiseId: string | null;
  selectedMovieIds: string[];
} {
  if (rosterCharacterIds.length === 0) {
    return {
      selectedFranchiseId: null,
      selectedMovieIds: []
    };
  }

  const characterById = new Map(
    catalogCharacters.map((character) => [character.character_key, character] as const)
  );
  const knownCharacters = rosterCharacterIds
    .map((characterId) => characterById.get(characterId))
    .filter((entry): entry is FranchiseCharacter => Boolean(entry));
  if (knownCharacters.length !== rosterCharacterIds.length) {
    return {
      selectedFranchiseId: null,
      selectedMovieIds: []
    };
  }

  const firstFranchiseId = knownCharacters[0].franchise_id;
  const belongsToSingleFranchise = knownCharacters.every(
    (character) => character.franchise_id === firstFranchiseId
  );
  if (!belongsToSingleFranchise) {
    return {
      selectedFranchiseId: null,
      selectedMovieIds: []
    };
  }

  return {
    selectedFranchiseId: firstFranchiseId,
    selectedMovieIds: [...new Set(knownCharacters.map((character) => character.movie_id))]
  };
}

/**
 * Fits the roster to the characters the selected movies offer. The same character has a different
 * key in each movie, so one whose movie was unchecked moves to its key in a movie still selected.
 * Tributes the person typed always stay.
 */
export function reconcileRosterWithMovies(
  rosterCharacterIds: readonly string[],
  selectableCharacters: readonly { character_key: string; display_name: string }[],
  characterName: (characterId: string) => string | undefined
): { roster: string[]; replacedIds: Record<string, string> } {
  const normalize = (name: string) => name.trim().toLocaleLowerCase();
  const selectableIds = new Set(selectableCharacters.map((character) => character.character_key));
  const idByName = new Map(
    selectableCharacters.map((character) => [
      normalize(character.display_name),
      character.character_key
    ])
  );
  const roster = new Set<string>();
  const replacedIds: Record<string, string> = {};

  for (const characterId of rosterCharacterIds) {
    if (characterId.startsWith('custom-') || selectableIds.has(characterId)) {
      roster.add(characterId);
      continue;
    }
    const name = characterName(characterId);
    const replacementId = name === undefined ? undefined : idByName.get(normalize(name));
    if (replacementId) {
      replacedIds[characterId] = replacementId;
      roster.add(replacementId);
    }
  }

  return { roster: [...roster], replacedIds };
}
