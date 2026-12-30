import { registerLocaleData } from '@angular/common';
import localeBg from '@angular/common/locales/bg';
import {
  ApplicationConfig,
  LOCALE_ID,
  inject,
  provideAppInitializer,
  provideEnvironmentInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideHttpClient, withFetch, withXsrfConfiguration } from '@angular/common/http';
import {
  TitleStrategy,
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
} from '@angular/router';
import { provideClientHydration, withHttpTransferCacheOptions } from '@angular/platform-browser';
import { SeoRouteService } from './core/seo/seo-route.service';
import { AstexTitleStrategy } from './core/title/astex-title-strategy';
import { routes } from './app.routes';
import { API_BASE_URL } from './core/api/api-base';
import { isPersonal } from './core/api/personal';
import { ContentStore } from './data/content.store';
import { MenuStore } from './data/menu.store';

registerLocaleData(localeBg);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: LOCALE_ID, useValue: 'bg' },
    // Browser: same origin, relative URLs. The server config overrides this with API_INTERNAL_URL
    // and rewrites requests in its HttpBackend (see app.config.server.ts).
    { provide: API_BASE_URL, useValue: '' },
    { provide: TitleStrategy, useExisting: AstexTitleStrategy },
    // Site texts and the menu are needed by every page: load them before the first render (SSR) and reuse the
    // transfer-cached responses in the browser. Both stores swallow request errors and stay empty.
    provideAppInitializer(() =>
      Promise.all([inject(ContentStore).load(), inject(MenuStore).load()]).then(() => undefined),
    ),
    // Baseline SEO tags for every route (canonical, robots, Open Graph).
    provideEnvironmentInitializer(() => void inject(SeoRouteService)),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
    ),
    provideHttpClient(
      withFetch(),
      withXsrfConfiguration({ cookieName: 'XSRF-TOKEN', headerName: 'X-XSRF-TOKEN' }),
    ),
    // Public GET responses fetched during SSR are reused on hydration; personal data is never cached.
    provideClientHydration(
      withHttpTransferCacheOptions({
        includePostRequests: false,
        filter: (req) => !isPersonal(req.url),
      }),
    ),
  ],
};
