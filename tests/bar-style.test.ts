import { describe, expect, it } from 'vitest';
import { BAR_STYLES, DEFAULT_BAR_STYLE, parseBarStyle } from '../src/renderer/barStyle';

describe('colour bar style preference', () => {
  it('defaults to tapering bars for a missing or unknown value', () => {
    expect(DEFAULT_BAR_STYLE).toBe('taper');
    for (const raw of [null, '', 'pill', 'TAPER', 'stacked']) expect(parseBarStyle(raw)).toBe('taper');
  });

  it('keeps every offered style', () => {
    for (const s of BAR_STYLES) expect(parseBarStyle(s.id)).toBe(s.id);
  });

  it('offers the three styles in Settings, the default first', () => {
    expect(BAR_STYLES.map((s) => s.id)).toEqual(['taper', 'stripe', 'edge']);
    expect(BAR_STYLES.map((s) => s.name)).toEqual(['Tapers smoothly', 'Rounded stripe', 'Full edge']);
  });
});
