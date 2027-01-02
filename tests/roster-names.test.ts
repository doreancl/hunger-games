import { describe, expect, it } from 'vitest';
import { MAX_TRIBUTE_NAME_LENGTH, parseRosterNames, pickUnusedNames } from '@/lib/roster-names';

describe('parseRosterNames', () => {
  it('reads a single typed name', () => {
    expect(parseRosterNames('  Ana María ')).toEqual(['Ana María']);
    expect(parseRosterNames('   ')).toEqual([]);
  });

  it('splits a pasted list and drops blank lines and list markers', () => {
    expect(parseRosterNames('1. Ana\r\n2) Beto\n\n- Caro\n• Dani\n* Eli')).toEqual([
      'Ana',
      'Beto',
      'Caro',
      'Dani',
      'Eli'
    ]);
    expect(parseRosterNames('Ana, Beto; Caro,')).toEqual(['Ana', 'Beto', 'Caro']);
  });

  it('keeps digits and hyphens that belong to the name', () => {
    expect(parseRosterNames('R2-D2\n7 de Nueve\nC-3PO')).toEqual(['R2-D2', '7 de Nueve', 'C-3PO']);
  });

  it('cuts names at the limit the match accepts', () => {
    expect(parseRosterNames('a'.repeat(60))[0]).toHaveLength(MAX_TRIBUTE_NAME_LENGTH);
  });
});

describe('pickUnusedNames', () => {
  it('never repeats a name the roster already has', () => {
    const picked = pickUnusedNames(['Alma', 'Bruno', 'Camila', 'Tomas'], [' alma', 'Tomás'], 4);
    expect([...picked].sort()).toEqual(['Bruno', 'Camila']);
  });

  it('returns what is left when the pool runs out', () => {
    expect(pickUnusedNames(['Alma'], [], 5, () => 0)).toEqual(['Alma']);
  });
});
