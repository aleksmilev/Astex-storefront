import { RenderMode, ServerRoute } from '@angular/ssr';

// Public pages are rendered per request (catalog data lives in Laravel and changes; there is no
// prerender because the build has no API to read from). Personal pages (cart, favorites, checkout,
// account) are client-rendered: nothing personal is fetched or rendered on the server.
// Keep in step with the route table in app.routes.ts.
export const serverRoutes: ServerRoute[] = [
  { path: 'zapitvane', renderMode: RenderMode.Client },
  { path: 'kolichka', renderMode: RenderMode.Client },
  { path: 'lyubimi', renderMode: RenderMode.Client },
  { path: 'porachka', renderMode: RenderMode.Client },
  { path: 'porachka/**', renderMode: RenderMode.Client },
  { path: 'vhod', renderMode: RenderMode.Client },
  { path: 'registratsia', renderMode: RenderMode.Client },
  { path: 'zabravena-parola', renderMode: RenderMode.Client },
  { path: 'nova-parola', renderMode: RenderMode.Client },
  { path: 'profil', renderMode: RenderMode.Client },
  { path: 'profil/**', renderMode: RenderMode.Client },
  { path: 'abonament', renderMode: RenderMode.Client },
  { path: 'katalog', renderMode: RenderMode.Server },
  { path: 'katalog/:categorySlug', renderMode: RenderMode.Server },
  { path: 'promotsii', renderMode: RenderMode.Server },
  { path: 'tarsene', renderMode: RenderMode.Server },
  { path: 'produkt/:slug', renderMode: RenderMode.Server },
  { path: '**', renderMode: RenderMode.Server },
];
