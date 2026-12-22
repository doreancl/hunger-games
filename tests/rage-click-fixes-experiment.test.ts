import { describe, expect, it } from 'vitest';
import {
  RAGE_CLICK_FIXES_EXPERIMENT_FLAG,
  isRageClickFixesEnabled,
  newRosterRowName
} from '@/app/new/match-studio-logic';

describe('rage-click fixes experiment', () => {
  it('uses its own PostHog flag', () => {
    expect(RAGE_CLICK_FIXES_EXPERIMENT_FLAG).toBe('hg-rage-click-fixes');
  });

  it('enables the fixes only for the test variant', () => {
    expect(isRageClickFixesEnabled('test')).toBe(true);
    expect(isRageClickFixesEnabled('control')).toBe(false);
    expect(isRageClickFixesEnabled(null)).toBe(false);
  });

  it('prefills "Tributo N" for the test variant and a blank row for control', () => {
    const defaultName = (position: number) => `Tributo ${position}`;
    expect(newRosterRowName(true, 3, defaultName)).toBe('Tributo 3');
    expect(newRosterRowName(false, 3, defaultName)).toBe('');
  });
});
