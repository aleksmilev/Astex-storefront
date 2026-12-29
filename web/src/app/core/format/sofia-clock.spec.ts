import { SofiaClock } from './sofia-clock';

describe('SofiaClock', () => {
  it('uses the Sofia calendar year, not UTC', () => {
    // 31 Dec 2026 23:30 UTC is already 1 Jan 2027 in Sofia (UTC+2).
    expect(SofiaClock.year(new Date('2026-12-31T23:30:00Z'))).toBe(2027);
    expect(SofiaClock.year(new Date('2026-06-15T12:00:00Z'))).toBe(2026);
  });
});
