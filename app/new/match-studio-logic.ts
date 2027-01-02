import {
  buildCharacterLabel,
  DEFAULT_FRANCHISE_CATALOG_SOURCE,
  normalizeFranchiseCatalog,
  type NormalizeFranchiseCatalogResult
} from '@/lib/domain/franchise-catalog';
import { recordCounterMetric, recordThresholdAlert } from '@/lib/observability';
import type {
  AdvanceTurnResponse,
  CyclePhase,
  EventType,
  MatchSnapshot,
  ParticipantState,
  SimulationSpeed
} from '@/lib/domain/types';

export const DEFAULT_CHARACTERS: string[] = [];
export const DEFAULT_SIMULATION_SPEED: SimulationSpeed = '2x';
export const DEFAULT_EVENT_PROFILE = 'balanced' as const;
export const DEFAULT_SURPRISE_LEVEL = 'normal' as const;

export const EVENT_TYPE_LABEL: Record<EventType, string> = {
  combat: 'Combate',
  alliance: 'Alianza',
  betrayal: 'Traición',
  resource: 'Recursos',
  hazard: 'Peligro',
  surprise: 'Sorpresa'
};

const EVENT_ACTION: Record<EventType, string> = {
  combat: 'chocan en combate directo',
  alliance: 'sellan una alianza estrategica',
  betrayal: 'rompen la confianza con una traición',
  resource: 'aseguran recursos críticos',
  hazard: 'resisten una amenaza del entorno',
  surprise: 'quedan atrapados en un giro inesperado'
};

export const SPEED_INTERVAL_MS: Record<SimulationSpeed, number> = {
  '1x': 1700,
  '2x': 980,
  '4x': 560
};

const SESSION_SIZE_HIGH_BYTES = 1024 * 1024;
const SESSION_SIZE_CRITICAL_BYTES = 1536 * 1024;
const INVALID_CATALOG_VERSION_ALERT_THRESHOLD = process.env.NODE_ENV === 'production' ? 1 : 3;

export const TRANSITION_STORAGE_KEY = 'hg_transition';
export const TRANSITION_MIN_VISIBLE_MS = 700;
export const TRANSITION_LONG_WAIT_MS = 3000;
export const TRANSITION_FADE_OUT_MS = 180;
export const FIRST_AUTOPLAY_DELAY_MS = 1200;
export { DEFAULT_FRANCHISE_CATALOG_SOURCE, buildCharacterLabel };

export type PlaybackSpeed = SimulationSpeed | 'pause';
export type TransitionDirection = 'lobby_to_match' | 'match_to_lobby';

export type TransitionOverlayState = {
  direction: TransitionDirection;
  showLongWait: boolean;
  isExiting: boolean;
};

export type FeedEvent = {
  id: string;
  turn_number: number;
  phase: CyclePhase;
  type: EventType;
  headline: string;
  impact: string;
  character_ids: string[];
  eliminated_character_ids?: string[];
  created_at: string;
};

export function getRuntimeMatch(snapshot: MatchSnapshot) {
  return snapshot.match;
}

export function getRuntimeSettings(snapshot: MatchSnapshot) {
  return snapshot.settings;
}

export function getRuntimeParticipants(snapshot: MatchSnapshot) {
  return snapshot.participants;
}

export const EMPTY_FEED: FeedEvent[] = [];

export function normalizeCatalogWithObservability(
  source: unknown,
  sourceLabel: string
): NormalizeFranchiseCatalogResult {
  const result = normalizeFranchiseCatalog(source);
  const invalidVersionCount = result.diagnostics.invalid_version_count;

  if (invalidVersionCount > 0) {
    const dimensions = {
      source: sourceLabel,
      environment: process.env.NODE_ENV ?? 'development'
    };
    const metric = recordCounterMetric(
      'catalog.invalid_version_count',
      invalidVersionCount,
      dimensions
    );
    recordThresholdAlert(
      'catalog.invalid_version_count.threshold',
      metric.total,
      INVALID_CATALOG_VERSION_ALERT_THRESHOLD,
      dimensions
    );
  }

  return result;
}

export function createBrowserUuid(): string | null {
  if (typeof window === 'undefined' || typeof crypto === 'undefined') {
    return null;
  }

  if (typeof crypto.randomUUID !== 'function') {
    return null;
  }

  return crypto.randomUUID();
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${Math.round((bytes / 1024) * 10) / 10} KB`;
  }
  return `${Math.round((bytes / (1024 * 1024)) * 100) / 100} MB`;
}

export function waitMs(durationMs: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, durationMs);
  });
}

export function sessionSizeTone(bytes: number): 'ok' | 'high' | 'critical' {
  if (bytes >= SESSION_SIZE_CRITICAL_BYTES) {
    return 'critical';
  }
  if (bytes >= SESSION_SIZE_HIGH_BYTES) {
    return 'high';
  }
  return 'ok';
}

export function sessionToneBadgeVariant(
  tone: ReturnType<typeof sessionSizeTone>
): 'success' | 'warning' | 'destructive' {
  if (tone === 'critical') {
    return 'destructive';
  }

  if (tone === 'high') {
    return 'warning';
  }

  return 'success';
}

export function countAlive(participants: ParticipantState[]): number {
  return participants.filter((participant) => participant.status !== 'eliminated').length;
}

export function phaseLabel(phase: CyclePhase | 'setup'): string {
  const labels: Record<CyclePhase | 'setup', string> = {
    setup: 'Setup',
    bloodbath: 'Bloodbath',
    day: 'Día',
    night: 'Noche',
    finale: 'Finale',
    god_mode: 'Intervención'
  };

  return labels[phase];
}

export function statusLabel(status: ParticipantState['status']): string {
  if (status === 'alive') {
    return 'Vivo';
  }
  if (status === 'injured') {
    return 'Herido';
  }

  return 'Eliminado';
}

function extractErrorMessage(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  if (!('error' in payload)) {
    return null;
  }

  const errorValue = (payload as { error?: unknown }).error;
  if (!errorValue || typeof errorValue !== 'object') {
    return null;
  }

  if (!('message' in errorValue)) {
    return null;
  }

  const message = (errorValue as { message?: unknown }).message;
  return typeof message === 'string' ? message : null;
}

export async function requestJson<T>(input: string, init?: RequestInit): Promise<T> {
  const response = await fetch(input, init);
  const payload = (await response.json().catch(() => null)) as unknown;

  if (!response.ok) {
    const message =
      extractErrorMessage(payload) ?? `Request failed (${response.status}) for ${input}`;
    throw new Error(message);
  }

  return payload as T;
}

export function feedFromSnapshot(snapshot: MatchSnapshot): FeedEvent[] {
  return [...snapshot.recent_events]
    .sort((left, right) => right.turn_number - left.turn_number)
    .map((event) => ({
      id: event.id,
      turn_number: event.turn_number,
      phase: event.phase,
      type: event.type,
      headline: event.narrative_text,
      impact: event.lethal
        ? 'Impacto: evento letal en el último intercambio.'
        : 'Impacto: tensión sube sin bajas directas.',
      character_ids: [],
      created_at: event.created_at
    }));
}

function summarizeActors(characterNames: string[]): string {
  if (characterNames.length === 0) {
    return 'La arena';
  }

  if (characterNames.length === 1) {
    return characterNames[0];
  }

  if (characterNames.length === 2) {
    return `${characterNames[0]} y ${characterNames[1]}`;
  }

  return `${characterNames[0]}, ${characterNames[1]} +${characterNames.length - 2}`;
}

function impactByType(type: EventType): string {
  if (type === 'alliance') {
    return 'Impacto: cohesión táctica en aumento.';
  }

  if (type === 'betrayal') {
    return 'Impacto: confianza rota y riesgo social alto.';
  }

  if (type === 'resource') {
    return 'Impacto: ventaja temporal de recursos.';
  }

  if (type === 'hazard') {
    return 'Impacto: presión ambiental sobre el roster.';
  }

  if (type === 'surprise') {
    return 'Impacto: la tensión global cambia sin previo aviso.';
  }

  return 'Impacto: intercambio agresivo entre participantes.';
}

export function feedFromAdvance(
  advance: AdvanceTurnResponse,
  participants: ParticipantState[]
): FeedEvent {
  const participantsById = new Map(participants.map((participant) => [participant.id, participant]));
  const eventParticipants = advance.event.participant_ids
    .map((participantId) => participantsById.get(participantId))
    .filter((participant): participant is ParticipantState => Boolean(participant));
  const actorNames = eventParticipants.map((participant) => participant.display_name);
  const eliminatedParticipants = advance.eliminated_ids
    .map((participantId) => participantsById.get(participantId))
    .filter((participant): participant is ParticipantState => Boolean(participant));
  const eliminatedNames = eliminatedParticipants.map((participant) => participant.display_name);

  const impact =
    eliminatedNames.length > 0
      ? `Impacto: ${eliminatedNames.join(', ')} queda fuera de la simulación.`
      : impactByType(advance.event.type);

  return {
    id: advance.event.id,
    turn_number: advance.turn_number,
    phase: advance.event.phase,
    type: advance.event.type,
    headline: `${summarizeActors(actorNames)} ${EVENT_ACTION[advance.event.type]}.`,
    impact,
    character_ids: eventParticipants.map((participant) => participant.character_id),
    eliminated_character_ids: eliminatedParticipants.map((participant) => participant.character_id),
    created_at: new Date().toISOString()
  };
}

export function relationDelta(type: EventType): number {
  if (type === 'alliance' || type === 'resource') {
    return 2;
  }

  if (type === 'betrayal') {
    return -3;
  }

  if (type === 'combat' || type === 'hazard') {
    return -1;
  }

  return 0;
}

export function relationTone(score: number): string {
  if (score >= 3) {
    return 'Alianza fuerte';
  }

  if (score >= 1) {
    return 'Coordinación estable';
  }

  if (score <= -3) {
    return 'Rivalidad crítica';
  }

  if (score <= -1) {
    return 'Fricción activa';
  }

  return 'Relación neutra';
}

export type RelationToneKey = 'strongAlliance' | 'stable' | 'criticalRivalry' | 'friction' | 'neutral';

/** Locale-neutral key for `relationTone`, used to look up translated labels. */
export function relationToneKey(score: number): RelationToneKey {
  if (score >= 3) {
    return 'strongAlliance';
  }
  if (score >= 1) {
    return 'stable';
  }
  if (score <= -3) {
    return 'criticalRivalry';
  }
  if (score <= -1) {
    return 'friction';
  }
  return 'neutral';
}

/**
 * Name for a row added with "Añadir": "Tributo N" with N = roster size + 1, moved up until no
 * tribute in the roster already uses it (removing a row and adding another could repeat a name).
 */
export function nextDefaultRosterName(
  usedNames: readonly string[],
  defaultName: (position: number) => string
): string {
  const used = new Set(usedNames.map((name) => name.trim().toLowerCase()));
  let position = usedNames.length + 1;
  while (used.has(defaultName(position).toLowerCase())) {
    position += 1;
  }
  return defaultName(position);
}

/** The names worth saving with a match: the ones the catalog can't give back. */
export function collectRosterNames(
  characterIds: string[],
  names: string[],
  catalogName: (characterId: string) => string
): Record<string, string> | undefined {
  const entries = characterIds
    .map((characterId, index) => [characterId, names[index]] as const)
    .filter(([characterId, name]) => name !== characterId && name !== catalogName(characterId));
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

/** Names for a saved roster. Typed tributes saved without a name get "Tributo N", not their id. */
export function restoreRosterNames(
  characterIds: string[],
  savedNames: Record<string, string> | undefined,
  defaultName: (position: number) => string
): Record<string, string> {
  const names = { ...savedNames };
  for (const characterId of characterIds) {
    if (names[characterId] === undefined && characterId.startsWith('custom-')) {
      names[characterId] = nextDefaultRosterName(Object.values(names), defaultName);
    }
  }
  return names;
}
