import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from '../../core/api/api.service';
import { RegistryGroup } from './editor-registry.model';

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

/** The admin-only `/api/editor/*` endpoints (segment 15.2). */
@Injectable({ providedIn: 'root' })
export class EditorApi {
  private readonly api = inject(ApiService);

  registry(): Observable<RegistryGroup[]> {
    return this.api.get<{ data: RegistryGroup[] }>('/api/editor/registry').pipe(map((r) => r.data));
  }

  saveGroup(id: string, body: SaveGroupBody): Observable<RegistryGroup> {
    return this.api
      .put<{ data: RegistryGroup }>(`/api/editor/content/${id}`, body)
      .pipe(map((r) => r.data));
  }

  resetGroup(id: string): Observable<RegistryGroup> {
    return this.api
      .delete<{ data: RegistryGroup }>(`/api/editor/content/${id}`)
      .pipe(map((r) => r.data));
  }

  uploadImage(file: File): Observable<UploadedImage> {
    const form = new FormData();
    form.append('image', file);
    return this.api.post<UploadedImage>('/api/editor/images', form);
  }
}
