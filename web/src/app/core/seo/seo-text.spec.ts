import { metaText } from './seo-text';

describe('metaText', () => {
  it('keeps a short text and collapses whitespace', () => {
    expect(metaText('  Лаптопи\n  с  фактура. ')).toBe('Лаптопи с фактура.');
  });

  it('cuts at a word boundary within 160 characters and adds an ellipsis', () => {
    const out = metaText('дума, '.repeat(60));
    expect(out.length).toBeLessThanOrEqual(160);
    expect(out.endsWith('дума…')).toBe(true);
  });

  it('cuts a single long word hard', () => {
    expect(metaText('а'.repeat(300))).toHaveLength(160);
  });
});
