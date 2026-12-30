import { validateField } from './validate-field';

const f = (type: string, max = 20, label = 'Поле') => ({ label, type, max });

describe('validateField', () => {
  it('requires a value (blank counts as empty)', () => {
    expect(validateField(f('text'), '')).toBe('Попълнете „Поле“.');
    expect(validateField(f('text'), '   ')).toBe('Попълнете „Поле“.');
  });

  it('limits the trimmed length', () => {
    expect(validateField(f('text', 5), 'abcdef')).toBe('„Поле“ е твърде дълго.');
    expect(validateField(f('text', 5), ' abcde ')).toBeNull();
  });

  it('checks email', () => {
    expect(validateField(f('email', 80, 'Имейл'), 'no-at')).toBe(
      'Въведете валиден имейл за „Имейл“.',
    );
    expect(validateField(f('email', 80), 'a@b.bg')).toBeNull();
  });

  it('checks phone numbers', () => {
    expect(validateField(f('tel', 20, 'Телефон'), 'abc')).toBe(
      'Въведете валиден телефон за „Телефон“.',
    );
    expect(validateField(f('tel'), '+359 2 000 00 00')).toBeNull();
    expect(validateField(f('tel'), '12345')).not.toBeNull();
  });

  it('checks addresses: web, mail, phone and internal links', () => {
    const rule = f('url', 200, 'Адрес');
    expect(validateField(rule, 'javascript:alert(1)')).toBe('Въведете валиден адрес за „Адрес“.');
    expect(validateField(rule, 'https://astex.bg/x')).toBeNull();
    expect(validateField(rule, 'mailto:a@b.bg')).toBeNull();
    expect(validateField(rule, 'tel:+3592')).toBeNull();
    expect(validateField(rule, '/info/kontakti')).toBeNull();
    expect(validateField(rule, '#how')).toBeNull();
    expect(validateField(rule, 'has space')).not.toBeNull();
  });

  it('applies the checks in order: empty, long, then type', () => {
    expect(validateField(f('email', 3), 'abcdef')).toBe('„Поле“ е твърде дълго.');
  });

  it('accepts long text with line breaks', () => {
    expect(validateField(f('long', 100), 'Ред едно\nРед две')).toBeNull();
  });
});
