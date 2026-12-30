import { SentryErrorHandler } from './sentry-error-handler';

describe('SentryErrorHandler', () => {
  afterEach(() => {
    document.head.querySelectorAll('meta[name="sentry-dsn"]').forEach((m) => m.remove());
    vi.restoreAllMocks();
  });

  it('does nothing without a DSN meta tag', async () => {
    const handler = new SentryErrorHandler();
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await handler.start(document);
    handler.handleError(new Error('boom'));

    expect(log).toHaveBeenCalled(); // still logged like the default handler
    expect((handler as unknown as { client: unknown }).client).toBeNull();
    expect((handler as unknown as { pending: unknown[] }).pending).toEqual([]);
  });

  it('queues errors that happen before Sentry has loaded when a DSN exists', () => {
    const meta = document.createElement('meta');
    meta.name = 'sentry-dsn';
    meta.content = 'https://key@example.invalid/1';
    document.head.appendChild(meta);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const handler = new SentryErrorHandler();

    handler.handleError(new Error('early'));

    expect((handler as unknown as { pending: unknown[] }).pending).toHaveLength(1);
  });
});
