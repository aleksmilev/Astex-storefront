import { Injectable, Signal, computed, inject, isDevMode, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../core/api/api.service';

export interface ContentImage {
  url: string;
  alt: string;
}

export interface ContentPayload {
  texts: Record<string, string>;
  images: Record<string, ContentImage>;
}

/**
 * Site texts and images from `GET /api/content` (registry values merged with their defaults).
 *
 * Every CMS-editable text renders through `text('home.hero.title')()` and every image through
 * `image('home.hero')()`; the host element also carries `data-cms-group` for the visual editor (segment 15).
 * Loaded once by an app initializer, so SSR has the data before the first render and the browser reuses the
 * HTTP transfer cache. If the request fails the store stays empty and the app still renders.
 */
@Injectable({ providedIn: 'root' })
export class ContentStore {
  private readonly api = inject(ApiService);

  private readonly texts = signal<Record<string, string>>({});
  private readonly images = signal<Record<string, ContentImage>>({});
  private readonly textSignals = new Map<string, Signal<string>>();
  private readonly imageSignals = new Map<string, Signal<ContentImage | null>>();
  private readonly warned = new Set<string>();

  readonly loaded = signal(false);

  /** Never throws: a failed request leaves the store empty (texts become `''`). */
  async load(): Promise<void> {
    try {
      this.apply(await firstValueFrom(this.api.get<ContentPayload>('/api/content')));
    } catch {
      this.apply({ texts: {}, images: {} });
    }
  }

  /**
   * Re-reads `/api/content` after an edit. The `_` parameter keeps the browser from answering with its
   * 60-second HTTP cache. Unlike `load()` this throws, so the editor can tell the admin.
   */
  async refresh(): Promise<void> {
    this.apply(
      await firstValueFrom(this.api.get<ContentPayload>('/api/content', { _: Date.now() })),
    );
  }

  /** Replaces the values (the visual editor calls this after a save). */
  apply(payload: ContentPayload): void {
    this.texts.set(payload.texts ?? {});
    this.images.set(payload.images ?? {});
    this.warned.clear();
    this.loaded.set(true);
  }

  /** The text for a registry key; `''` when the key is unknown (logged once in dev mode). */
  text(key: string): Signal<string> {
    let value = this.textSignals.get(key);
    if (!value) {
      value = computed(() => {
        const text = this.texts()[key];
        if (text === undefined) {
          this.warnMissing(key);
          return '';
        }
        return text;
      });
      this.textSignals.set(key, value);
    }
    return value;
  }

  image(key: string): Signal<ContentImage | null> {
    let value = this.imageSignals.get(key);
    if (!value) {
      value = computed(() => this.images()[key] ?? null);
      this.imageSignals.set(key, value);
    }
    return value;
  }

  private warnMissing(key: string): void {
    if (isDevMode() && this.loaded() && !this.warned.has(key)) {
      this.warned.add(key);
      console.warn(`[content] Unknown key "${key}"`);
    }
  }
}
