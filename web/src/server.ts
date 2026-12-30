import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import * as Sentry from '@sentry/node';
import express from 'express';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const browserDistFolder = join(import.meta.dirname, '../browser');

/**
 * `Link: rel=preload` entries for the variable Sofia Sans body font (Cyrillic and Latin subsets). The file names carry a build
 * hash, so they are read from the build output at start. Preloading starts the download with the HTML instead of
 * after the CSS (segment 16 rule 11). The condensed face is for headings only; its fallback in fonts.css keeps the
 * layout stable until it arrives.
 */
function fontPreloadHeader(): string | null {
  try {
    const links = readdirSync(join(browserDistFolder, 'media'))
      .filter((file) => /^sofia-sans-(cyrillic|latin)-wght-normal-.+\.woff2$/.test(file))
      .map((file) => `</media/${file}>; rel=preload; as=font; type="font/woff2"; crossorigin`);
    return links.length ? links.join(', ') : null;
  } catch {
    return null;
  }
}

const fontPreload = fontPreloadHeader();

/**
 * Error monitoring (segment 16 rule 25). `SENTRY_DSN_WEB` is read at run time, so the image is the same everywhere.
 * Without it nothing is initialised and no request leaves the server. The browser gets the same DSN through a
 * `<meta name="sentry-dsn">` tag added to every HTML response (see `withSentryMeta`).
 */
const sentryDsn = process.env['SENTRY_DSN_WEB']?.trim() || null;
const sentryRelease = process.env['SENTRY_RELEASE']?.trim() || null;
if (sentryDsn) {
  Sentry.init({
    dsn: sentryDsn,
    release: sentryRelease || undefined,
    environment: process.env['NODE_ENV'] || 'production',
    // Sentry 11: no cookies, headers, bodies, query strings or user info are collected.
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
    tracesSampleRate: 0,
  });
}

/** Adds the DSN meta tag to an HTML response so the browser can start Sentry without a build-time value. */
async function withSentryMeta(response: Response): Promise<Response> {
  if (!sentryDsn || !(response.headers.get('content-type') ?? '').includes('text/html')) {
    return response;
  }
  const html = (await response.text()).replace(
    '</head>',
    `<meta name="sentry-dsn" content="${sentryDsn.replace(/"/g, '&quot;')}">` +
      (sentryRelease ? `<meta name="sentry-release" content="${sentryRelease.replace(/"/g, '&quot;')}">` : '') +
      '</head>',
  );
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  return new Response(html, { status: response.status, statusText: response.statusText, headers });
}

const app = express();
const angularApp = new AngularNodeAppEngine();

/**
 * Liveness check for the container healthcheck, answered before Angular.
 */
app.get('/healthz', (_req, res) => {
  res.type('text/plain').send('ok');
});

/**
 * Example Express Rest API endpoints can be defined here.
 * Uncomment and define endpoints as necessary.
 *
 * Example:
 * ```ts
 * app.get('/api/{*splat}', (req, res) => {
 *   // Handle API request
 * });
 * ```
 */

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  if (fontPreload) {
    res.setHeader('Link', fontPreload);
  }
  angularApp
    .handle(req)
    .then((response) => {
      if (response && response.status >= 500 && sentryDsn) {
        Sentry.captureMessage(`SSR responded ${response.status} for ${req.method} ${req.path}`, 'error');
      }
      return response ? withSentryMeta(response) : null;
    })
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

/** Unhandled errors in the Express chain (only reported when Sentry is on). */
app.use((error: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (sentryDsn) {
    Sentry.captureException(error);
  }
  if (res.headersSent) {
    return next(error);
  }
  res.status(500).type('text/plain').send('Internal Server Error');
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
