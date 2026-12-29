import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../core/api/api.service';

export interface MenuCategory {
  name: string;
  slug: string;
  kind: 'listing' | 'page';
  /** Name of a storefront icon (`laptop`, `server`, ...) or null. */
  icon: string | null;
  /** Router path, e.g. `/katalog/laptopi` or `/izrabotka-na-saitove`. */
  path: string;
  product_count: number;
}

export interface MenuGroup {
  id: number;
  name: string;
  categories: MenuCategory[];
}

interface MenuPayload {
  groups: MenuGroup[];
  categories: MenuCategory[];
}

/**
 * The catalog menu from `GET /api/menu`: groups with their categories (mega menu) and the flat ordered list
 * (home aside, breadcrumbs). Loaded by an app initializer; a failed request leaves it empty.
 */
@Injectable({ providedIn: 'root' })
export class MenuStore {
  private readonly api = inject(ApiService);
  private readonly data = signal<MenuPayload>({ groups: [], categories: [] });

  readonly groups = computed(() => this.data().groups);
  readonly categories = computed(() => this.data().categories);

  async load(): Promise<void> {
    try {
      this.data.set(await firstValueFrom(this.api.get<MenuPayload>('/api/menu')));
    } catch {
      this.data.set({ groups: [], categories: [] });
    }
  }
}
