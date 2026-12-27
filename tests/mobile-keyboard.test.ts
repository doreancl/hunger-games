import { describe, expect, it } from 'vitest';
import { scrollDeltaToReveal } from '@/lib/mobile-keyboard';

describe('mobile keyboard', () => {
  it('scrolls a field hidden by the keyboard to the middle of the visible area', () => {
    const visibleArea = { offsetTop: 0, height: 400 };
    expect(scrollDeltaToReveal({ top: 500, bottom: 540 }, visibleArea)).toBe(320);
    expect(scrollDeltaToReveal({ top: -60, bottom: -20 }, visibleArea)).toBe(-240);
    expect(scrollDeltaToReveal({ top: 500, bottom: 540 }, { offsetTop: 200, height: 400 })).toBe(0);
  });

  it('does not scroll when the field is already visible', () => {
    expect(scrollDeltaToReveal({ top: 100, bottom: 140 }, { offsetTop: 0, height: 400 })).toBe(0);
  });
});
