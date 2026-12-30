import { DOCUMENT, Location } from '@angular/common';
import {
  ComponentRef,
  EnvironmentInjector,
  Injectable,
  PLATFORM_ID,
  createComponent,
  inject,
  ApplicationRef,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../api/api.service';
import { AdminPreviewLinkComponent } from './admin-preview-link.component';
import {
  EditorHandle,
  EditorSession,
  EditorSessionResponse,
  PREVIEW_KEY,
} from './editor-session.model';

const RECHECK_MIN_MS = 60_000;

/**
 * Starts the visual editor, only in the browser and only for a signed-in admin (segment 15):
 *   1. handles `?preview=1|0` (sessionStorage flag, query removed from the URL),
 *   2. asks `GET /api/editor/session`,
 *   3. admin, no preview: lazy `import()` of the editor chunk and `mountEditor()`;
 *      admin, preview: the floating «Админ панел» link instead.
 * Guests and customers get `{admin: null}` and never download the editor code. When the tab becomes visible
 * again the session is re-checked (at most once a minute), so an admin logout elsewhere removes the editor.
 */
@Injectable({ providedIn: 'root' })
export class EditorBootstrapService {
  private readonly api = inject(ApiService);
  private readonly injector = inject(EnvironmentInjector);
  private readonly appRef = inject(ApplicationRef);
  private readonly location = inject(Location);
  private readonly document = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  private started = false;
  private lastCheck = 0;
  private handle: EditorHandle | null = null;
  private link: ComponentRef<AdminPreviewLinkComponent> | null = null;

  /** True while the editor (not the preview link) is mounted. */
  get active(): boolean {
    return this.handle !== null;
  }

  /** Call once after the first render. A no-op on the server and on a second call. */
  async start(): Promise<void> {
    if (!this.browser || this.started) {
      return;
    }
    this.started = true;
    this.handlePreviewParam();
    await this.check();
    this.document.addEventListener('visibilitychange', () => {
      if (
        this.document.visibilityState === 'visible' &&
        Date.now() - this.lastCheck >= RECHECK_MIN_MS
      ) {
        void this.check();
      }
    });
  }

  /** Removes the editor and the preview link (the admin session ended). */
  unload(): void {
    this.handle?.destroy();
    this.handle = null;
    this.link?.destroy();
    this.link = null;
  }

  private async check(): Promise<void> {
    this.lastCheck = Date.now();
    let session: EditorSession | null = null;
    try {
      const response = await firstValueFrom(
        this.api.get<EditorSessionResponse>('/api/editor/session'),
      );
      session =
        response.admin && response.urls ? { admin: response.admin, urls: response.urls } : null;
    } catch {
      // A failed probe keeps whatever is mounted: only an answer of "no admin" removes the editor.
      return;
    }

    if (!session) {
      this.unload();
      return;
    }
    if (this.handle || this.link) {
      return;
    }
    if (this.previewOn()) {
      this.mountPreviewLink(session);
      return;
    }
    const { mountEditor } = await import('../../features/editor/editor.entry');
    this.handle = await mountEditor(this.injector, session);
  }

  private mountPreviewLink(session: EditorSession): void {
    const host = this.document.createElement('astex-admin-preview-link');
    this.document.body.append(host);
    this.link = createComponent(AdminPreviewLinkComponent, {
      environmentInjector: this.injector,
      hostElement: host,
    });
    this.link.setInput('href', session.urls.panel);
    this.appRef.attachView(this.link.hostView);
  }

  private previewOn(): boolean {
    try {
      return sessionStorage.getItem(PREVIEW_KEY) === '1';
    } catch {
      return false;
    }
  }

  /** `?preview=1` sets the flag, `?preview=0` clears it; either way the parameter leaves the URL. */
  private handlePreviewParam(): void {
    const [path, query = ''] = this.location.path().split('?');
    const params = new URLSearchParams(query);
    const value = params.get('preview');
    if (value === null) {
      return;
    }
    try {
      if (value === '1') {
        sessionStorage.setItem(PREVIEW_KEY, '1');
      } else if (value === '0') {
        sessionStorage.removeItem(PREVIEW_KEY);
      }
    } catch {
      // Storage unavailable: preview mode cannot persist.
    }
    params.delete('preview');
    // An empty path would make the browser keep the current URL, query included.
    this.location.replaceState(path || '/', params.toString());
  }
}
