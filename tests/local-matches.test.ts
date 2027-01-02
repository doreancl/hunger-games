import { describe, expect, it } from 'vitest';
import {
  createLocalMatchFromSetup,
  getSetupValidation,
  LOCAL_MATCHES_SNAPSHOT_VERSION,
  LOCAL_MATCHES_STORAGE_KEY,
  type LocalMatchSummary,
  loadLocalMatchesFromStorage,
  parseLocalMatches,
  saveLocalMatchesToStorage,
  serializeLocalMatches,
  startFillCount
} from '@/lib/local-matches';

const ROSTER = Array.from({ length: 10 }, (_, index) => `char-${index + 1}`);

function buildSummary(id: string, updatedAt: string) {
  return {
    ...createLocalMatchFromSetup(
      {
        roster_character_ids: ROSTER,
        seed: null,
        simulation_speed: '1x',
        event_profile: 'balanced',
        surprise_level: 'normal'
      },
      '2026-02-16T10:00:00.000Z',
      id
    ),
    updated_at: updatedAt
  };
}

describe('getSetupValidation', () => {
  it('accepts any roster under the maximum: the start fills the ones too small to play', () => {
    expect(getSetupValidation([]).is_valid).toBe(true);
    expect(getSetupValidation(['1']).is_valid).toBe(true);
    expect([0, 1, 2, 9, 10, 48].map(startFillCount)).toEqual([10, 9, 0, 0, 0, 0]);
  });

  it('passes when roster size is valid', () => {
    const roster = Array.from({ length: 10 }, (_, index) => `char-${index}`);
    const validation = getSetupValidation(roster);
    expect(validation).toEqual({ is_valid: true, issues: [] });
  });

  it('enforces upper bound', () => {
    const validRoster = Array.from({ length: 48 }, (_, index) => `char-${index}`);
    const invalidRoster = Array.from({ length: 49 }, (_, index) => `char-${index}`);

    expect(getSetupValidation(validRoster)).toEqual({ is_valid: true, issues: [] });
    expect(getSetupValidation(invalidRoster)).toEqual({
      is_valid: false,
      issues: ['No puedes seleccionar mas de 48 personajes.']
    });
  });

  it('rejects duplicated characters in roster', () => {
    const roster = ['char-1', 'char-2', 'char-2', 'char-3', 'char-4', 'char-5', 'char-6', 'char-7', 'char-8', 'char-9'];

    expect(getSetupValidation(roster)).toEqual({
      is_valid: false,
      issues: ['No puedes repetir personajes en el roster.']
    });
  });
});

describe('parseLocalMatches', () => {
  it('returns empty list for invalid, corrupted or legacy payloads', () => {
    expect(parseLocalMatches(null)).toEqual([]);
    expect(parseLocalMatches('{bad-json')).toEqual([]);
    expect(parseLocalMatches('[]')).toEqual([]);
    expect(parseLocalMatches('{}')).toEqual([]);
  });

  it('parses versioned snapshots and sorts by updated_at desc', () => {
    const older = buildSummary('m1', '2026-02-16T10:01:00.000Z');
    const newer = buildSummary('m2', '2026-02-16T10:05:00.000Z');

    const parsed = parseLocalMatches(serializeLocalMatches([older, newer]));
    expect(parsed).toHaveLength(2);
    expect(parsed[0].id).toBe('m2');
    expect(parsed[1].id).toBe('m1');
  });

  it('returns empty list when checksum does not match payload contents', () => {
    const envelope = JSON.parse(serializeLocalMatches([buildSummary('m1', '2026-02-16T10:01:00.000Z')])) as {
      snapshot_version: number;
      checksum: string;
      matches: Array<{
        turn_number: number;
      }>;
    };
    envelope.matches[0].turn_number = 9;

    expect(parseLocalMatches(JSON.stringify(envelope))).toEqual([]);
  });

  it('returns empty list for incompatible snapshot version', () => {
    const envelope = JSON.parse(serializeLocalMatches([buildSummary('m1', '2026-02-16T10:01:00.000Z')])) as {
      snapshot_version: number;
    };
    envelope.snapshot_version = LOCAL_MATCHES_SNAPSHOT_VERSION + 1;

    expect(parseLocalMatches(JSON.stringify(envelope))).toEqual([]);
  });
});

describe('local match serialization helpers', () => {
  it('creates setup snapshot from config', () => {
    const match = createLocalMatchFromSetup(
      {
        roster_character_ids: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'],
        seed: 'seed-x',
        simulation_speed: '4x',
        event_profile: 'aggressive',
        surprise_level: 'high'
      },
      '2026-02-16T10:00:00.000Z',
      'match-1'
    );

    expect(match).toEqual({
      id: 'match-1',
      created_at: '2026-02-16T10:00:00.000Z',
      updated_at: '2026-02-16T10:00:00.000Z',
      roster_character_ids: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'],
      cycle_phase: 'setup',
      turn_number: 0,
      alive_count: 10,
      total_participants: 10,
      settings: {
        seed: 'seed-x',
        simulation_speed: '4x',
        event_profile: 'aggressive',
        surprise_level: 'high'
      }
    });
  });

  it('serializes without losing shape', () => {
    const payload = [buildSummary('match-2', '2026-02-16T10:00:00.000Z')];

    const serialized = serializeLocalMatches(payload);
    const parsedEnvelope = JSON.parse(serialized) as {
      snapshot_version: number;
      checksum: string;
      matches: unknown[];
    };
    expect(parsedEnvelope.snapshot_version).toBe(LOCAL_MATCHES_SNAPSHOT_VERSION);
    expect(typeof parsedEnvelope.checksum).toBe('string');
    expect(parsedEnvelope.checksum.length).toBeGreaterThan(0);
    expect(parsedEnvelope.matches).toHaveLength(1);

    expect(parseLocalMatches(serialized)).toEqual(payload);
  });
});

describe('matches whose keys are not in schema order', () => {
  // The order the manual save button gets from the runtime snapshot.
  function withRuntimeKeyOrder(match: LocalMatchSummary): LocalMatchSummary {
    const { seed, simulation_speed, event_profile, surprise_level } = match.settings;
    return { ...match, settings: { surprise_level, event_profile, simulation_speed, seed } };
  }

  // Same algorithm as the versions already deployed: checksum over the matches exactly as given.
  function checksumAsGiven(matches: unknown): string {
    let hash = 2166136261;
    for (const char of JSON.stringify({ snapshot_version: 1, matches })) {
      hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
  }

  const older = buildSummary('m1', '2026-02-16T10:01:00.000Z');
  const newer = buildSummary('m2', '2026-02-16T10:05:00.000Z');

  function serializedByOldVersion(matches: LocalMatchSummary[]) {
    return { snapshot_version: 1, checksum: checksumAsGiven(matches), matches };
  }

  it('reads back what it saved, byte for byte as the earlier version expects it', () => {
    const serialized = serializeLocalMatches([withRuntimeKeyOrder(newer), older]);

    expect(parseLocalMatches(serialized)).toEqual([newer, older]);
    // An open tab with the earlier version only accepts this exact text.
    expect(serialized).toBe(JSON.stringify(serializedByOldVersion([newer, older])));
  });

  it('recovers a history the earlier version left unreadable, and heals it on the next save', () => {
    const broken = JSON.stringify(serializedByOldVersion([withRuntimeKeyOrder(newer), older]));
    const loaded = loadLocalMatchesFromStorage({ getItem: () => broken });

    expect(loaded).toEqual({ matches: [newer, older], error: null });
    expect(serializeLocalMatches(loaded.matches)).toBe(
      JSON.stringify(serializedByOldVersion([newer, older]))
    );
  });

  it('still rejects changed data when the keys are in another order', () => {
    const envelope = serializedByOldVersion([withRuntimeKeyOrder(newer), older]);
    envelope.matches[0].turn_number = 9;

    expect(parseLocalMatches(JSON.stringify(envelope))).toEqual([]);
  });

  it('keeps the stored history when a match could not be read back', () => {
    const writes: string[] = [];
    const storage = { setItem: (_key: string, value: string) => void writes.push(value) };

    expect(saveLocalMatchesToStorage(storage, [{ ...newer, alive_count: 99 }, older]).ok).toBe(false);
    expect(writes).toEqual([]);
  });
});

describe('local storage safety helpers', () => {
  it('handles read errors', () => {
    const storage = {
      getItem() {
        throw new Error('blocked');
      }
    };

    expect(loadLocalMatchesFromStorage(storage)).toEqual({
      matches: [],
      error: 'No fue posible leer partidas locales en este navegador.'
    });
  });

  it('handles write errors', () => {
    const storage = {
      setItem() {
        throw new Error('quota');
      }
    };
    const payload = [
      createLocalMatchFromSetup(
        {
          roster_character_ids: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'],
          seed: null,
          simulation_speed: '1x',
          event_profile: 'balanced',
          surprise_level: 'normal'
        },
        '2026-02-16T10:00:00.000Z',
        'match-write'
      )
    ];

    expect(saveLocalMatchesToStorage(storage, payload)).toEqual({
      ok: false,
      error: 'No fue posible guardar la partida en este navegador.'
    });
  });

  it('returns unrecoverable message when snapshot is corrupted', () => {
    const storage = {
      getItem(key: string) {
        if (key === LOCAL_MATCHES_STORAGE_KEY) {
          return '{bad-json';
        }
        return null;
      }
    };

    expect(loadLocalMatchesFromStorage(storage)).toEqual({
      matches: [],
      error: 'partida no recuperable. Inicia una nueva partida.'
    });
  });

  it('returns unrecoverable message when snapshot version is incompatible', () => {
    const storage = {
      getItem(key: string) {
        if (key === LOCAL_MATCHES_STORAGE_KEY) {
          return JSON.stringify({
            snapshot_version: LOCAL_MATCHES_SNAPSHOT_VERSION + 1,
            checksum: '00000000',
            matches: []
          });
        }
        return null;
      }
    };

    expect(loadLocalMatchesFromStorage(storage)).toEqual({
      matches: [],
      error: 'partida no recuperable. Inicia una nueva partida.'
    });
  });

  it('loads valid snapshots from storage', () => {
    const newer = buildSummary('m2', '2026-02-16T10:05:00.000Z');
    const older = buildSummary('m1', '2026-02-16T10:01:00.000Z');
    const storage = {
      getItem(key: string) {
        if (key === LOCAL_MATCHES_STORAGE_KEY) {
          return serializeLocalMatches([older, newer]);
        }
        return null;
      }
    };

    expect(loadLocalMatchesFromStorage(storage)).toEqual({
      matches: [newer, older],
      error: null
    });
  });
});
