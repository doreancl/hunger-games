import { describe, expect, it } from 'vitest';
import {
  RAGE_CLICK_FIXES_EXPERIMENT_FLAG,
  isRageClickFixesEnabled,
  newRosterRowName,
  previewExperimentVariant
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

describe('preview experiment variant', () => {
  function memoryStorage() {
    const data = new Map<string, string>();
    return {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value)
    };
  }

  it('does nothing outside Vercel previews', () => {
    expect(previewExperimentVariant(undefined, '?ab=b', memoryStorage())).toBeNull();
    expect(previewExperimentVariant('production', '?ab=b', memoryStorage())).toBeNull();
    expect(previewExperimentVariant('development', '', memoryStorage())).toBeNull();
  });

  it('defaults previews to the test variant', () => {
    expect(previewExperimentVariant('preview', '', memoryStorage())).toBe('test');
    expect(previewExperimentVariant('preview', '?ab=zzz', null)).toBe('test');
  });

  it('lets ?ab=a|b pick a variant and remembers it for the tab', () => {
    const storage = memoryStorage();
    expect(previewExperimentVariant('preview', '?ab=a', storage)).toBe('control');
    expect(previewExperimentVariant('preview', '', storage)).toBe('control');
    expect(previewExperimentVariant('preview', '?ab=B', storage)).toBe('test');
    expect(previewExperimentVariant('preview', '', storage)).toBe('test');
  });
});
