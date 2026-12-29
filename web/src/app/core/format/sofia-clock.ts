const YEAR = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Sofia', year: 'numeric' });

/** Clock for business time in Europe/Sofia. SSR-safe (no browser APIs), so server and browser agree. */
export const SofiaClock = {
  year(now: Date = new Date()): number {
    return Number(YEAR.format(now));
  },
};
