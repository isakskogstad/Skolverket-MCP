import { describe, expect, it } from 'vitest';
import { clean, htmlToText, jsonResult, matches, paginate } from '../src/format.js';

describe('htmlToText', () => {
  it('converts headings, paragraphs, lists and entities', () => {
    const text = htmlToText('<h3>Centralt inneh&aring;ll</h3><p>Taluppfattning &amp; tals anv&auml;ndning</p><ul><li>Bråk</li><li>Procent</li></ul>');
    expect(text).toBe('## Centralt innehåll\n\nTaluppfattning & tals användning\n\n- Bråk\n- Procent');
  });
});

describe('clean', () => {
  it('drops HAL links and nulls, and converts HTML strings', () => {
    expect(clean({ name: 'A', missing: null, _links: { self: {} }, purpose: '<p>Syfte</p>', list: [null, { links: 1, x: 1 }] })).toEqual({
      name: 'A',
      purpose: 'Syfte',
      list: [{ x: 1 }],
    });
  });

  it('leaves plain strings with angle brackets alone', () => {
    expect(clean('a < b och b > c')).toBe('a < b och b > c');
  });
});

describe('matches', () => {
  it('is case- and diacritic-insensitive and requires every term', () => {
    expect(matches('malmo', 'Malmö')).toBe(true);
    expect(matches('MATEMATIK 1c', 'Matematik 1c', 'MATMAT01c')).toBe(true);
    expect(matches('matematik 2c', 'Matematik 1c')).toBe(false);
    expect(matches(undefined, 'vad som helst')).toBe(true);
  });
});

describe('paginate', () => {
  it('reports totals and the next offset', () => {
    expect(paginate([1, 2, 3, 4, 5], 2, 2)).toEqual({ total: 5, offset: 2, returned: 2, hasMore: true, nextOffset: 4, items: [3, 4] });
    expect(paginate([1, 2], 0, 50).hasMore).toBe(false);
  });
});

describe('jsonResult', () => {
  it('truncates oversized payloads with a notice', () => {
    const result = jsonResult({ text: 'x'.repeat(200_000) });
    const text = (result.content[0] as { text: string }).text;
    expect(text.length).toBeLessThan(70_000);
    expect(text).toContain('SVARET ÄR AVKORTAT');
  });
});
