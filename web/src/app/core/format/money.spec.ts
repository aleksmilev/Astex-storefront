import { moneyCents, vatLabel } from './money';

describe('moneyCents', () => {
  it('formats like the demo', () => {
    expect(moneyCents(68900)).toBe('689,00 €');
    expect(moneyCents(104900)).toBe('1 049,00 €');
    expect(moneyCents(1234560)).toBe('12 345,60 €');
    expect(moneyCents(0)).toBe('0,00 €');
    expect(moneyCents(5)).toBe('0,05 €');
    expect(moneyCents(-150)).toBe('-1,50 €');
  });

  it('uses a plain space (U+0020) as the thousands separator', () => {
    expect(moneyCents(104900).charCodeAt(1)).toBe(0x20);
    expect(moneyCents(104900)).not.toMatch(/[\u00a0\u202f]/);
  });

  it('labels the VAT mode', () => {
    expect(vatLabel(false)).toBe('без ДДС');
    expect(vatLabel(true)).toBe('с ДДС');
  });
});
