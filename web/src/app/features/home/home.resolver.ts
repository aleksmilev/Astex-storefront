import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { catchError, of } from 'rxjs';
import { ApiService } from '../../core/api/api.service';
import { HomeData } from './home.model';

/** Loads `GET /api/home` before the page renders (SSR waits for it; the transfer cache serves the browser). */
export const homeResolver: ResolveFn<HomeData | null> = () =>
  inject(ApiService)
    .get<HomeData>('/api/home')
    .pipe(catchError(() => of(null)));
