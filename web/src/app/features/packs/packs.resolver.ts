import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { ApiService } from '../../core/api/api.service';
import { Pack } from '../../data/pack.model';

/** Loads `GET /api/packs` (the visible packs in admin order) before the page renders. A failure shows the empty panel. */
export const packsResolver: ResolveFn<Pack[]> = () =>
  inject(ApiService)
    .get<{ data: Pack[] }>('/api/packs')
    .pipe(
      map((r) => r.data),
      catchError(() => of([])),
    );
