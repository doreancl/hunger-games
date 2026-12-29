import { describe, expect, it } from 'vitest';
import { nextDefaultRosterName } from '@/app/new/match-studio-logic';

const defaultName = (position: number) => `Tributo ${position}`;

describe('nextDefaultRosterName', () => {
  it('uses the next position in the roster', () => {
    expect(nextDefaultRosterName([], defaultName)).toBe('Tributo 1');
    expect(nextDefaultRosterName(['Tributo 1', 'Tributo 2'], defaultName)).toBe('Tributo 3');
  });

  it('skips a name another tribute already has', () => {
    // Tributo 1..3 added, Tributo 2 removed: the next row must not be a second "Tributo 3".
    expect(nextDefaultRosterName(['Tributo 1', 'Tributo 3'], defaultName)).toBe('Tributo 4');
    expect(nextDefaultRosterName(['tributo 3 ', 'Katniss'], defaultName)).toBe('Tributo 4');
  });
});
