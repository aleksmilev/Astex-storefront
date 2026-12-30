import { ErrorHandler } from '@angular/core';

type SentryClient = { captureException(error: unknown): unknown };

/**
 * Browser error monitoring (segment 16 rule 25). The DSN comes from `<meta name="sentry-dsn">`, which the SSR
 * server adds at run time. Without it nothing is loaded: the Sentry code is a separate chunk that is only
 * fetched when a DSN exists, so the initial bundle stays small and dev/CI make no network calls.
 */
export class SentryErrorHandler extends ErrorHandler {
  private client: SentryClient | null = null;
  private readonly pending: unknown[] = [];

  /** Starts Sentry after the app has bootstrapped. No-op without a DSN. */
  async start(doc: Document): Promise<void> {
    const dsn = doc.querySelector<HTMLMetaElement>('meta[name="sentry-dsn"]')?.content?.trim();
    if (!dsn) {
      return;
    }
    const Sentry = await import('@sentry/angular');
    Sentry.init({
      dsn,
      release:
        doc.querySelector<HTMLMetaElement>('meta[name="sentry-release"]')?.content || undefined,
      environment: 'production',
      // Sentry 11: no cookies, headers, bodies, query strings or user info are collected.
      dataCollection: {
        userInfo: false,
        cookies: false,
        httpHeaders: false,
        httpBodies: [],
        urlQueryParams: false,
      },
      tracesSampleRate: 0,
    });
    this.client = Sentry;
    for (const error of this.pending.splice(0)) {
      Sentry.captureException(error);
    }
  }

  override handleError(error: unknown): void {
    super.handleError(error);
    if (this.client) {
      this.client.captureException(error);
    } else if (this.pending.length < 20 && hasDsn()) {
      this.pending.push(error);
    }
  }
}

function hasDsn(): boolean {
  return typeof document !== 'undefined' && !!document.querySelector('meta[name="sentry-dsn"]');
}
