import {
  mergeApplicationConfig,
  ApplicationConfig,
  Injector,
  inject,
  runInInjectionContext,
} from '@angular/core';
import { FetchBackend, HttpBackend } from '@angular/common/http';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';
import { API_BASE_URL } from './core/api/api-base';
import { apiBaseInterceptor } from './core/api/api-base.interceptor';

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    // SSR calls Laravel over the internal network (dev: http://api:8000, prod: http://nginx:8080).
    // This file is server-only, so the browser bundle never references `process`.
    {
      provide: API_BASE_URL,
      useFactory: () => process.env['API_INTERNAL_URL'] ?? 'http://api:8000',
    },
    // The URL rewrite runs in the backend, i.e. AFTER the HTTP transfer cache. The cache key must keep the
    // relative `/api/...` URL the browser uses, otherwise hydration misses and every request repeats.
    {
      provide: HttpBackend,
      useFactory: () => {
        const injector = inject(Injector);
        const fetchBackend = inject(FetchBackend);
        return {
          handle: (req) =>
            runInInjectionContext(injector, () =>
              apiBaseInterceptor(req, (r) => fetchBackend.handle(r)),
            ),
        } satisfies HttpBackend;
      },
    },
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
