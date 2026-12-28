import { plural } from './plural';

describe('plural', () => {
  it('uses the singular only for exactly 1', () => {
    expect(plural(1, 'продукт', 'продукта')).toBe('1 продукт');
    expect(plural(0, 'продукт', 'продукта')).toBe('0 продукта');
    expect(plural(2, 'запазен продукт', 'запазени продукта')).toBe('2 запазени продукта');
    expect(plural(21, 'продукт', 'продукта')).toBe('21 продукта');
  });
});
