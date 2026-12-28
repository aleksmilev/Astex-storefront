import { RenderMode, ServerRoute } from '@angular/ssr';

// Catalog pages change with the data in Laravel, so render them per request.
// Switch individual static pages (e.g. /about) to RenderMode.Prerender as they are added.
export const serverRoutes: ServerRoute[] = [
  {
    path: '**',
    renderMode: RenderMode.Server,
  },
];
