import { isDevMode } from '@angular/core';
import { Routes } from '@angular/router';

export const routes: Routes = [
  // Dev-only UI gallery (see src/app/dev). Not registered in production builds.
  ...(isDevMode()
    ? [
        {
          path: '__ui',
          loadComponent: () =>
            import('./dev/ui-gallery.component').then((m) => m.UiGalleryComponent),
        },
      ]
    : []),
];
