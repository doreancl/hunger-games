import { describe, expect, it } from 'vitest';
import { collectRosterNames, restoreRosterNames } from '@/app/new/match-studio-logic';
import {
  LOCAL_ROSTER_NAMES_STORAGE_KEY,
  loadRosterNames,
  syncRosterNames
} from '@/lib/local-roster-names';

const defaultName = (position: number) => `Tributo ${position}`;
const catalogName = (id: string) => (id === 'sw-luke' ? 'Luke Skywalker' : id);

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value)
  };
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

  it('saves names by match and drops those of deleted matches', () => {
    const storage = memoryStorage();
    syncRosterNames(storage, ['m-1'], { matchId: 'm-1', names: { 'custom-1': 'Ana' } });
    syncRosterNames(storage, ['m-2', 'm-1'], { matchId: 'm-2', names: { 'custom-1': 'Beto' } });
    expect(loadRosterNames(storage, 'm-1')).toEqual({ 'custom-1': 'Ana' });

    syncRosterNames(storage, ['m-3', 'm-2'], { matchId: 'm-3', names: undefined });
    expect(loadRosterNames(storage, 'm-1')).toBeUndefined();
    expect(loadRosterNames(storage, 'm-2')).toEqual({ 'custom-1': 'Beto' });
    expect(loadRosterNames(storage, 'm-3')).toBeUndefined();
  });

  it('treats unreadable names as missing and survives a full storage', () => {
    expect(loadRosterNames(memoryStorage({ [LOCAL_ROSTER_NAMES_STORAGE_KEY]: '{bad' }), 'm-1')).toBeUndefined();
    expect(loadRosterNames(memoryStorage({ [LOCAL_ROSTER_NAMES_STORAGE_KEY]: '{"m-1":3}' }), 'm-1')).toBeUndefined();
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      }
    };
    expect(() =>
      syncRosterNames(full, ['m-1'], { matchId: 'm-1', names: { 'custom-1': 'Ana' } })
    ).not.toThrow();
  });
});
