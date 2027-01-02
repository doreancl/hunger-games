import { describe, expect, it } from 'vitest';
import { collectRosterNames, restoreRosterNames } from '@/app/new/match-studio-logic';
import { createLocalMatchFromSetup, parseLocalMatches, serializeLocalMatches } from '@/lib/local-matches';

const defaultName = (position: number) => `Tributo ${position}`;
const catalogName = (id: string) => (id === 'sw-luke' ? 'Luke Skywalker' : id);

function buildMatch(rosterNames?: Record<string, string>) {
  return createLocalMatchFromSetup(
    {
      roster_character_ids: ['custom-1', 'sw-luke'],
      seed: null,
      simulation_speed: '2x',
      event_profile: 'balanced',
      surprise_level: 'normal',
      roster_names: rosterNames
    },
    '2027-01-02T10:00:00.000Z',
    'match-1'
  );
}

describe('names of a saved roster', () => {
  it('saves only the names the catalog cannot give back', () => {
    expect(
      collectRosterNames(['custom-1', 'sw-luke', 'custom-2'], ['Ana', 'Luke Skywalker', 'custom-2'], catalogName)
    ).toEqual({ 'custom-1': 'Ana' });
    expect(collectRosterNames(['sw-luke'], ['Lucas'], catalogName)).toEqual({ 'sw-luke': 'Lucas' });
    expect(collectRosterNames(['sw-luke'], ['Luke Skywalker'], catalogName)).toBeUndefined();
  });

  it('gives default names to typed tributes saved without one', () => {
    expect(restoreRosterNames(['custom-1', 'sw-luke', 'custom-2'], undefined, defaultName)).toEqual({
      'custom-1': 'Tributo 1',
      'custom-2': 'Tributo 2'
    });
    expect(restoreRosterNames(['custom-1'], { 'custom-1': 'Ana' }, defaultName)).toEqual({ 'custom-1': 'Ana' });
  });

  it('reads back matches with and without names', () => {
    const named = buildMatch({ 'custom-1': 'Ana' });
    const older = { ...buildMatch(), id: 'match-0' };
    expect(older).not.toHaveProperty('roster_names');
    expect(parseLocalMatches(serializeLocalMatches([named, older]))).toEqual([named, older]);
    // A turn played or a manual save rewrites the summary: it must still pass the checksum.
    const updated = { ...named, turn_number: 3, updated_at: '2027-01-02T11:00:00.000Z' };
    expect(parseLocalMatches(serializeLocalMatches([updated]))).toEqual([updated]);
  });
});
