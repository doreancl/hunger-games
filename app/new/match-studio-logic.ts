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
  betrayal: 'Traicion',
  resource: 'Recursos',
  hazard: 'Peligro',
  surprise: 'Sorpresa'
};

const EVENT_ACTION: Record<EventType, string> = {
  combat: 'chocan en combate directo',
  alliance: 'sellan una alianza estrategica',
  betrayal: 'rompen la confianza con una traicion',
  resource: 'aseguran recursos criticos',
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
    day: 'Dia',
    night: 'Noche',
    finale: 'Finale',
    god_mode: 'Intervencion'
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
        ? 'Impacto: evento letal en el ultimo intercambio.'
        : 'Impacto: tension sube sin bajas directas.',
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
    return 'Impacto: cohesion tactica en aumento.';
  }

  if (type === 'betrayal') {
    return 'Impacto: confianza rota y riesgo social alto.';
  }

  if (type === 'resource') {
    return 'Impacto: ventaja temporal de recursos.';
  }

  if (type === 'hazard') {
    return 'Impacto: presion ambiental sobre el roster.';
  }

  if (type === 'surprise') {
    return 'Impacto: la tension global cambia sin previo aviso.';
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
      ? `Impacto: ${eliminatedNames.join(', ')} queda fuera de la simulacion.`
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
    return 'Coordinacion estable';
  }

  if (score <= -3) {
    return 'Rivalidad critica';
  }

  if (score <= -1) {
    return 'Friccion activa';
  }

  return 'Relacion neutra';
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

/** PostHog experiment flag for the rage-click fixes (roster "Añadir" + fixed notices). */
export const RAGE_CLICK_FIXES_EXPERIMENT_FLAG = 'hg-rage-click-fixes';

/** Only the experiment's `test` variant gets the fixes; control, no flag or no PostHog keep today's UI. */
export function isRageClickFixesEnabled(variant: string | null): boolean {
  return variant === 'test';
}

/**
 * Name for a row added with "Añadir". With the fixes, every row starts as "Tributo N" so each
 * click visibly adds a row; otherwise it starts blank (one pending blank row at a time).
 */
export function newRosterRowName(
  fixesEnabled: boolean,
  position: number,
  defaultName: (position: number) => string
): string {
  return fixesEnabled ? defaultName(position) : '';
}

/** Query parameter that picks an experiment variant on Vercel previews: `?ab=a` (control) or `?ab=b` (test). */
export const PREVIEW_VARIANT_PARAM = 'ab';
const PREVIEW_VARIANT_STORAGE_KEY = 'hunger-games.preview-ab';

/**
 * On a Vercel preview (built without PostHog, so no flag ever arrives) reviewers would always
 * see control. Previews default to `test` instead, and `?ab=a|b` picks one; the choice is kept
 * for the browser tab. Anywhere else (production, local dev, e2e) this returns null and the
 * real PostHog flag decides.
 */
export function previewExperimentVariant(
  vercelEnv: string | undefined,
  search: string,
  storage: Pick<Storage, 'getItem' | 'setItem'> | null
): 'control' | 'test' | null {
  if (vercelEnv !== 'preview') {
    return null;
  }
  const requested = new URLSearchParams(search).get(PREVIEW_VARIANT_PARAM)?.toLowerCase();
  if (requested === 'a' || requested === 'b') {
    storage?.setItem(PREVIEW_VARIANT_STORAGE_KEY, requested);
  }
  const chosen = requested === 'a' || requested === 'b' ? requested : storage?.getItem(PREVIEW_VARIANT_STORAGE_KEY);
  return chosen === 'a' ? 'control' : 'test';
}
