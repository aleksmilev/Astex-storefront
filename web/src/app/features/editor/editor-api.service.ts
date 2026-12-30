import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from '../../core/api/api.service';
import { RegistryGroup } from './editor-registry.model';

/** The admin-only `/api/editor/*` endpoints (segment 15.2). */
@Injectable({ providedIn: 'root' })
export class EditorApi {
  private readonly api = inject(ApiService);

  registry(): Observable<RegistryGroup[]> {
    return this.api.get<{ data: RegistryGroup[] }>('/api/editor/registry').pipe(map((r) => r.data));
  }
}
