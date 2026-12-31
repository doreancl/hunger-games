import { describe, expect, it } from 'vitest';
import { keyboardInset, scrollDeltaToReveal } from '@/lib/mobile-keyboard';

describe('mobile keyboard', () => {
  it('scrolls a field hidden by the keyboard to the middle of the visible area', () => {
    const visibleArea = { offsetTop: 0, height: 400 };
    expect(scrollDeltaToReveal({ top: 500, bottom: 540 }, visibleArea)).toBe(320);
    expect(scrollDeltaToReveal({ top: -60, bottom: -20 }, visibleArea)).toBe(-240);
    expect(scrollDeltaToReveal({ top: 500, bottom: 540 }, { offsetTop: 200, height: 400 })).toBe(0);
  });

  it('measures how much of the page bottom the keyboard covers', () => {
    expect(keyboardInset(844, { offsetTop: 0, height: 500, scale: 1 })).toBe(344);
    // iOS may also shift the visible area down over the page.
    expect(keyboardInset(844, { offsetTop: 100, height: 500, scale: 1 })).toBe(244);
    expect(keyboardInset(844, { offsetTop: 400, height: 500, scale: 1 })).toBe(0);
  });

  it('ignores browser toolbars and pinch zoom', () => {
    expect(keyboardInset(844, { offsetTop: 0, height: 790, scale: 1 })).toBe(0);
    expect(keyboardInset(844, { offsetTop: 0, height: 422, scale: 2 })).toBe(0);
  });

  it('does not scroll when the field is already visible', () => {
    expect(scrollDeltaToReveal({ top: 100, bottom: 140 }, { offsetTop: 0, height: 400 })).toBe(0);
  });
});
