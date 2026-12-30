import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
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
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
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
