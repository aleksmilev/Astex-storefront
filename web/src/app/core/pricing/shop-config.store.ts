import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiService } from '../api/api.service';
import { ShopConfig } from './pricing';

/** Shop rules from `GET /api/shop-config`, loaded once (during SSR, then reused through the transfer cache). */
@Injectable({ providedIn: 'root' })
export class ShopConfigStore {
  private readonly api = inject(ApiService);
  private readonly state = signal<ShopConfig | null>(null);

  readonly config = this.state.asReadonly();
  readonly loaded = computed(() => this.state() !== null);

  constructor() {
    this.api.get<ShopConfig>('/api/shop-config').subscribe({
      next: (cfg) => this.state.set(cfg),
      error: () => this.state.set(null),
    });
  }
}
