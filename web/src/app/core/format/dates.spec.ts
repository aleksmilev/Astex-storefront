import { formatDate, formatDateTime } from './dates';

describe('dates (Europe/Sofia)', () => {
  it('formats timestamps as dd.mm.yy, HH:mm', () => {
    expect(formatDateTime('2026-12-28T15:05:00Z')).toBe('28.12.26, 17:05');
    expect(formatDateTime('2026-07-15T00:00:00Z')).toBe('15.07.26, 03:00');
    expect(formatDateTime(null)).toBe('');
    expect(formatDateTime('nonsense')).toBe('');
  });

  it('follows the DST change on 2026-03-29', () => {
    expect(formatDateTime('2026-03-29T00:30:00Z')).toBe('29.03.26, 02:30'); // UTC+2
    expect(formatDateTime('2026-03-29T01:00:00Z')).toBe('29.03.26, 04:00'); // UTC+3
    expect(formatDateTime('2026-10-25T00:30:00Z')).toBe('25.10.26, 03:30'); // still UTC+3
    expect(formatDateTime('2026-10-25T01:30:00Z')).toBe('25.10.26, 03:30'); // back to UTC+2
  });

  it('formats dates as dd.mm.yyyy', () => {
    expect(formatDate('2026-03-05')).toBe('05.03.2026');
    expect(formatDate('2026-12-31T22:30:00Z')).toBe('01.01.2027');
    expect(formatDate(undefined)).toBe('');
  });
});
