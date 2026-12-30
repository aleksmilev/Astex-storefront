import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';
import { ApiError, ApiService } from '../../core/api/api.service';
import { EditorBootstrapService } from '../../core/editor/editor-bootstrap.service';
import { ToastService } from '../../core/toast/toast.service';
import { RegistryGroup } from './editor-registry.model';

export const SESSION_EXPIRED = 'Сесията ви е изтекла. Влезте отново в административния панел.';

export interface SaveGroupBody {
  values: Record<string, string>;
  images: Record<string, { path: string; alt: string }>;
}

export interface UploadedImage {
  path: string;
  url: string;
  width: number;
  height: number;
}

export interface InfoSectionBody {
  heading: string;
  html: string;
}

export interface InfoPageBody {
  title: string;
  lead: string;
  sections: InfoSectionBody[];
}

/** An info page as stored: `{{phone}}`-style placeholders are kept. */
export interface RawInfoPage extends InfoPageBody {
  key: string;
  slug: string;
}

/** The admin-only `/api/editor/*` endpoints (segment 15.2). */
@Injectable({ providedIn: 'root' })
export class EditorApi {
  private readonly api = inject(ApiService);
  private readonly bootstrap = inject(EditorBootstrapService);
  private readonly toast = inject(ToastService);

  /**
   * A 401 means the admin session ended (idle, 12 h, logout elsewhere): tell the admin once and remove the editor.
   * The error still reaches the caller, whose dialog is being closed.
   */
  private guarded<T>(request: Observable<T>): Observable<T> {
    return request.pipe(
      catchError((error: unknown) => {
        if (error instanceof ApiError && error.status === 401) {
          this.toast.show(SESSION_EXPIRED);
          this.bootstrap.unload();
        }
        return throwError(() => error);
      }),
    );
  }

  registry(): Observable<RegistryGroup[]> {
    return this.guarded(this.api.get<{ data: RegistryGroup[] }>('/api/editor/registry')).pipe(
      map((r) => r.data),
    );
  }

  saveGroup(id: string, body: SaveGroupBody): Observable<RegistryGroup> {
    return this.guarded(
      this.api.put<{ data: RegistryGroup }>(`/api/editor/content/${id}`, body),
    ).pipe(map((r) => r.data));
  }

  resetGroup(id: string): Observable<RegistryGroup> {
    return this.guarded(this.api.delete<{ data: RegistryGroup }>(`/api/editor/content/${id}`)).pipe(
      map((r) => r.data),
    );
  }

  uploadImage(file: File): Observable<UploadedImage> {
    const form = new FormData();
    form.append('image', file);
    return this.guarded(this.api.post<UploadedImage>('/api/editor/images', form));
  }

  infoPage(slug: string): Observable<RawInfoPage> {
    return this.guarded(
      this.api.get<{ data: RawInfoPage }>(`/api/editor/info-pages/${encodeURIComponent(slug)}`),
    ).pipe(map((r) => r.data));
  }

  saveInfoPage(slug: string, body: InfoPageBody): Observable<RawInfoPage> {
    return this.guarded(
      this.api.put<{ data: RawInfoPage }>(
        `/api/editor/info-pages/${encodeURIComponent(slug)}`,
        body,
      ),
    ).pipe(map((r) => r.data));
  }
}
