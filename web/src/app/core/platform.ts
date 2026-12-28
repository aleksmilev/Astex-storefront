import { PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

/** True in the browser. Call in an injection context (constructor, field initializer, `inject` callback). */
export function isBrowser(): boolean {
  return isPlatformBrowser(inject(PLATFORM_ID));
}

/** Runs `fn` only in the browser and returns its result (undefined on the server). Needs an injection context. */
export function runInBrowser<T>(fn: () => T): T | undefined {
  return isBrowser() ? fn() : undefined;
}

/** localStorage that never throws: a no-op on the server, with storage disabled or when the quota is full. */
export const browserStorage = {
  get(key: string): string | null {
    try {
      return typeof window === 'undefined' ? null : window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string): boolean {
    try {
      if (typeof window === 'undefined') return false;
      window.localStorage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  },
  remove(key: string): void {
    try {
      if (typeof window !== 'undefined') window.localStorage.removeItem(key);
    } catch {
      /* storage unavailable */
    }
  },
};
