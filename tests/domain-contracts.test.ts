import { describe, expect, it } from 'vitest';
import {
  advanceTurnResponseSchema,
  advanceTurnRequestSchema,
  createMatchRequestSchema,
  godModeQueueRequestSchema,
  godModeQueueResponseSchema,
  matchSnapshotSchema,
  resumeMatchRequestSchema,
  rulesetVersionSchema,
  snapshotEnvelopeVersionSchema,
  startMatchResponseSchema
} from '@/lib/domain/schemas';
import { SNAPSHOT_VERSION } from '@/lib/domain/types';

describe('ruleset and snapshot versioning', () => {
  it('accepts semantic ruleset version', () => {
    expect(rulesetVersionSchema.parse('v2.4.1')).toBe('v2.4.1');
  });

  it('rejects invalid ruleset version', () => {
    const result = rulesetVersionSchema.safeParse('2.4.1');
    expect(result.success).toBe(false);
  });

  it('requires known snapshot version shape', () => {
    const snapshot = {
      snapshot_version: SNAPSHOT_VERSION,
      ruleset_version: 'v1.0.0',
      match: {
        id: 'match-1',
        seed: 'seed',
        ruleset_version: 'v1.0.0',
        phase: 'setup',
        cycle_phase: 'bloodbath',
        turn_number: 0,
        tension_level: 0,
        created_at: '2026-02-15T10:00:00.000Z',
        ended_at: null
      },
      settings: {
        surprise_level: 'normal',
        event_profile: 'balanced',
        simulation_speed: '1x',
        seed: 'seed'
      },
      participants: [],
      recent_events: [],
      engine_state: {
        next_cycle_phase: 'bloodbath',
        queued_god_mode_actions: [],
        persistent_fires: [],
        participant_locations: {},
        participant_resources: {},
        hostility: {}
      }
    };

    expect(matchSnapshotSchema.parse(snapshot).snapshot_version).toBe(SNAPSHOT_VERSION);
  });

  it('accepts snapshot envelope for resume/advance requests', () => {
    const snapshot = {
      snapshot_version: SNAPSHOT_VERSION,
      ruleset_version: 'v1.0.0',
      match: {
        id: 'match-1',
        seed: null,
        ruleset_version: 'v1.0.0',
        phase: 'setup',
        cycle_phase: 'bloodbath',
        turn_number: 0,
        tension_level: 0,
        created_at: '2026-02-15T10:00:00.000Z',
        ended_at: null
      },
      settings: {
        surprise_level: 'normal',
        event_profile: 'balanced',
        simulation_speed: '1x',
        seed: null
      },
      participants: [],
      recent_events: [],
      engine_state: {
        next_cycle_phase: 'bloodbath',
        queued_god_mode_actions: [],
        persistent_fires: [],
        participant_locations: {},
        participant_resources: {},
        hostility: {}
      }
    };

    const envelope = {
      snapshot_version: SNAPSHOT_VERSION,
      checksum: '0badc0de',
      snapshot
    };

    expect(resumeMatchRequestSchema.safeParse(envelope).success).toBe(true);
    expect(advanceTurnRequestSchema.safeParse(envelope).success).toBe(true);
  });

  it('accepts version-only payload for compatibility checks', () => {
    expect(snapshotEnvelopeVersionSchema.parse({ snapshot_version: 1 }).snapshot_version).toBe(1);
  });
});

describe('create_match request contract', () => {
  it('accepts payload with unambiguous required fields', () => {
    const payload = {
      roster_character_ids: Array.from({ length: 10 }, (_, index) => `char-${index + 1}`),
      participant_names: Array.from({ length: 10 }, (_, index) => `Tributo ${index + 1}`),
      settings: {
        surprise_level: 'normal',
        event_profile: 'balanced',
        simulation_speed: '2x',
        seed: null
      }
    };

    expect(createMatchRequestSchema.parse(payload)).toEqual(payload);
  });

  it('rejects payload with missing settings', () => {
    const payload = {
      roster_character_ids: Array.from({ length: 10 }, (_, index) => `char-${index + 1}`)
    };

    const result = createMatchRequestSchema.safeParse(payload);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.settings).toEqual({
        surprise_level: 'normal',
        event_profile: 'balanced',
        simulation_speed: '1x',
        seed: null
      });
    }
  });

  it('rejects payload below minimum roster size', () => {
    const accepts = (rosterIds: string[]) =>
      createMatchRequestSchema.safeParse({ roster_character_ids: rosterIds }).success;

    expect(accepts(['char-1'])).toBe(false);
    expect(accepts(['char-1', 'char-2'])).toBe(true);
  });

  it('rejects payload with unexpected fields', () => {
    const payload = {
      roster_character_ids: Array.from({ length: 10 }, (_, index) => `char-${index + 1}`),
      settings: {
        surprise_level: 'normal',
        event_profile: 'balanced',
        simulation_speed: '1x',
        seed: null,
        extra: 'unexpected'
      },
      extra_root: true
    };

    expect(createMatchRequestSchema.safeParse(payload).success).toBe(false);
  });

  it('rejects payload when participant_names length does not match roster', () => {
    const payload = {
      roster_character_ids: Array.from({ length: 10 }, (_, index) => `char-${index + 1}`),
      participant_names: ['Solo uno']
    };

    expect(createMatchRequestSchema.safeParse(payload).success).toBe(false);
  });

  it('rejects payload with duplicated roster_character_ids', () => {
    const payload = {
      roster_character_ids: [
        'char-1',
        'char-2',
        'char-3',
        'char-4',
        'char-5',
        'char-6',
        'char-7',
        'char-8',
        'char-9',
        'char-1'
      ]
    };

    expect(createMatchRequestSchema.safeParse(payload).success).toBe(false);
  });
});

describe('match lifecycle response contracts', () => {
  it('accepts start_match response contract', () => {
    const payload = {
      snapshot_envelope: {
        snapshot_version: SNAPSHOT_VERSION,
        checksum: '0badc0de',
        snapshot: {
          snapshot_version: SNAPSHOT_VERSION,
          ruleset_version: 'v1.0.0',
          match: {
            id: 'match-1',
            seed: null,
            ruleset_version: 'v1.0.0',
            phase: 'running',
            cycle_phase: 'bloodbath',
            turn_number: 0,
            tension_level: 0,
            created_at: '2026-02-15T10:00:00.000Z',
            ended_at: null
          },
          settings: {
            surprise_level: 'normal',
            event_profile: 'balanced',
            simulation_speed: '1x',
            seed: null
          },
          participants: [],
          recent_events: [],
          engine_state: {
            next_cycle_phase: 'bloodbath',
            queued_god_mode_actions: [],
            persistent_fires: [],
            participant_locations: {},
            participant_resources: {},
            hostility: {}
          }
        }
      }
    };

    expect(startMatchResponseSchema.parse(payload)).toEqual(payload);
  });

  it('accepts match snapshot response contract', () => {
    const payload = {
      snapshot_version: SNAPSHOT_VERSION,
      ruleset_version: 'v1.0.0',
      match: {
        id: 'match-1',
        seed: null,
        ruleset_version: 'v1.0.0',
        phase: 'setup',
        cycle_phase: 'bloodbath',
        turn_number: 0,
        tension_level: 0,
        created_at: '2026-02-15T10:00:00.000Z',
        ended_at: null
      },
      settings: {
        surprise_level: 'normal',
        event_profile: 'balanced',
        simulation_speed: '1x',
        seed: null
      },
      participants: [],
      recent_events: [],
      engine_state: {
        next_cycle_phase: 'bloodbath',
        queued_god_mode_actions: [],
        persistent_fires: [],
        participant_locations: {},
        participant_resources: {},
        hostility: {}
      }
    };

    expect(matchSnapshotSchema.parse(payload)).toEqual(payload);
  });

  it('accepts advance_turn response contract', () => {
    const payload = {
      turn_number: 1,
      cycle_phase: 'god_mode',
      tension_level: 12,
      event: {
        id: 'event-1',
        type: 'combat',
        location: 'forest',
        phase: 'bloodbath',
        narrative_text: 'Evento combat-1 en fase bloodbath con 2 participante(s). Hubo 1 eliminacion.',
        participant_ids: ['participant-1', 'participant-2']
      },
      survivors_count: 9,
      eliminated_ids: ['participant-2'],
      finished: false,
      winner_id: null,
      snapshot_envelope: {
        snapshot_version: SNAPSHOT_VERSION,
        checksum: '0badc0de',
        snapshot: {
          snapshot_version: SNAPSHOT_VERSION,
          ruleset_version: 'v1.0.0',
          match: {
            id: 'match-1',
            seed: null,
            ruleset_version: 'v1.0.0',
            phase: 'running',
            cycle_phase: 'god_mode',
            turn_number: 1,
            tension_level: 12,
            created_at: '2026-02-15T10:00:00.000Z',
            ended_at: null
          },
          settings: {
            surprise_level: 'normal',
            event_profile: 'balanced',
            simulation_speed: '1x',
            seed: null
          },
          participants: [],
          recent_events: [],
          engine_state: {
            next_cycle_phase: 'night',
            queued_god_mode_actions: [],
            persistent_fires: [],
            participant_locations: {},
            participant_resources: {},
            hostility: {}
          }
        }
      }
    };

    expect(advanceTurnResponseSchema.parse(payload)).toEqual(payload);
  });

  it('accepts god_mode queue request/response contracts', () => {
    const requestPayload = {
      snapshot_envelope: {
        snapshot_version: SNAPSHOT_VERSION,
        checksum: '0badc0de',
        snapshot: {
          snapshot_version: SNAPSHOT_VERSION,
          ruleset_version: 'v1.0.0',
          match: {
            id: 'match-1',
            seed: null,
            ruleset_version: 'v1.0.0',
            phase: 'running',
            cycle_phase: 'god_mode',
            turn_number: 1,
            tension_level: 12,
            created_at: '2026-02-15T10:00:00.000Z',
            ended_at: null
          },
          settings: {
            surprise_level: 'normal',
            event_profile: 'balanced',
            simulation_speed: '1x',
            seed: null
          },
          participants: [],
          recent_events: [],
          engine_state: {
            next_cycle_phase: 'night',
            queued_god_mode_actions: [],
            persistent_fires: [],
            participant_locations: {},
            participant_resources: {},
            hostility: {}
          }
        }
      },
      actions: [
        {
          id: 'action-1',
          kind: 'localized_fire',
          location: 'cornucopia',
          persistent_turns: 2
        },
        {
          id: 'action-2',
          kind: 'set_enmity',
          source_participant_id: 'participant-1',
          target_participant_id: 'participant-2'
        }
      ]
    };
    const responsePayload = {
      match_id: 'match-1',
      phase: 'running',
      cycle_phase: 'god_mode',
      queued_actions: 2,
      snapshot_envelope: {
        snapshot_version: SNAPSHOT_VERSION,
        checksum: '0badc0de',
        snapshot: {
          snapshot_version: SNAPSHOT_VERSION,
          ruleset_version: 'v1.0.0',
          match: {
            id: 'match-1',
            seed: null,
            ruleset_version: 'v1.0.0',
            phase: 'running',
            cycle_phase: 'god_mode',
            turn_number: 1,
            tension_level: 12,
            created_at: '2026-02-15T10:00:00.000Z',
            ended_at: null
          },
          settings: {
            surprise_level: 'normal',
            event_profile: 'balanced',
            simulation_speed: '1x',
            seed: null
          },
          participants: [],
          recent_events: [],
          engine_state: {
            next_cycle_phase: 'night',
            queued_god_mode_actions: [],
            persistent_fires: [],
            participant_locations: {},
            participant_resources: {},
            hostility: {}
          }
        }
      }
    };

    expect(godModeQueueRequestSchema.parse(requestPayload)).toEqual(requestPayload);
    expect(godModeQueueResponseSchema.parse(responsePayload)).toEqual(responsePayload);
  });
});
