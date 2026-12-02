import { describe, expect, it } from 'vitest';
import { CARD_STYLES, parseCardStyle } from '../src/renderer/cardStyle';

describe('compact card style preference', () => {
  it('defaults to stacked for a missing or unknown value', () => {
    expect(parseCardStyle(null)).toBe('stacked');
    expect(parseCardStyle('')).toBe('stacked');
    expect(parseCardStyle('compact')).toBe('stacked');
    expect(parseCardStyle('stacked')).toBe('stacked');
  });

  it('keeps title only', () => {
    expect(parseCardStyle('title')).toBe('title');
  });

  it('offers both styles in Settings, stacked first', () => {
    expect(CARD_STYLES.map((s) => s.id)).toEqual(['stacked', 'title']);
  });
});
