import { Location } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EditorBootstrapService } from './editor-bootstrap.service';
import { EditorSessionResponse, PREVIEW_KEY } from './editor-session.model';

const ADMIN: EditorSessionResponse = {
  admin: { id: 1, name: 'Мария' },
  urls: {
    panel: 'http://localhost:8000/admin',
    account: 'http://localhost:8000/admin/my-account',
    logout: '/api/editor/logout',
    product_edit: 'http://localhost:8000/admin/products/{id}/edit',
    category_edit: 'http://localhost:8000/admin/categories/{id}/edit',
  },
};

describe('EditorBootstrapService', () => {
  function setup(platform: 'browser' | 'server' = 'browser') {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PLATFORM_ID, useValue: platform },
      ],
    });
    return {
      service: TestBed.inject(EditorBootstrapService),
      http: TestBed.inject(HttpTestingController),
      location: TestBed.inject(Location),
    };
  }

  async function run(service: EditorBootstrapService, http: HttpTestingController, body: object) {
    const started = service.start();
    http.expectOne('/api/editor/session').flush(body);
    await started;
    TestBed.inject(ApplicationRef).tick();
  }

  beforeEach(() => sessionStorage.clear());
  afterEach(() => {
    TestBed.inject(EditorBootstrapService).unload();
    document
      .querySelectorAll('astex-editor-toolbar, astex-admin-preview-link')
      .forEach((e) => e.remove());
    sessionStorage.clear();
  });

  it('does nothing for a guest or customer ({admin: null}) and loads no editor', async () => {
    const { service, http } = setup();
    await run(service, http, { admin: null });
    expect(service.active).toBe(false);
    expect(document.querySelector('astex-editor-toolbar')).toBeNull();
    expect(document.querySelector('astex-admin-preview-link')).toBeNull();
    expect(document.documentElement.classList.contains('admin-view')).toBe(false);
  });

  it('mounts the toolbar for an admin', async () => {
    const { service, http } = setup();
    await run(service, http, ADMIN);
    expect(service.active).toBe(true);
    expect(document.body.firstElementChild?.tagName.toLowerCase()).toBe('astex-editor-toolbar');
    expect(document.documentElement.classList.contains('admin-view')).toBe(true);
    expect(document.querySelector('astex-admin-preview-link')).toBeNull();
  });

  it('shows the floating link, not the toolbar, in preview mode', async () => {
    sessionStorage.setItem(PREVIEW_KEY, '1');
    const { service, http } = setup();
    await run(service, http, ADMIN);
    expect(service.active).toBe(false);
    expect(document.querySelector('astex-editor-toolbar')).toBeNull();
    const link = document.querySelector('astex-admin-preview-link a') as HTMLAnchorElement;
    expect(link.textContent).toBe('Админ панел');
    expect(link.getAttribute('href')).toBe(ADMIN.urls!.panel);
    link.addEventListener('click', (e) => e.preventDefault());
    link.click();
    expect(sessionStorage.getItem(PREVIEW_KEY)).toBeNull();
  });

  it('?preview=1 sets the flag and leaves the URL, other parameters stay', async () => {
    const { service, http, location } = setup();
    location.go('/katalog', 'marka=dell&preview=1');
    await run(service, http, { admin: null });
    expect(sessionStorage.getItem(PREVIEW_KEY)).toBe('1');
    expect(location.path()).toBe('/katalog?marka=dell');
  });

  it('?preview=0 clears the flag', async () => {
    sessionStorage.setItem(PREVIEW_KEY, '1');
    const { service, http, location } = setup();
    location.go('/', 'preview=0');
    await run(service, http, { admin: null });
    expect(sessionStorage.getItem(PREVIEW_KEY)).toBeNull();
    expect(location.path()).toBe('');
  });

  it('removes the editor when a later check says the admin is gone', async () => {
    const { service, http } = setup();
    await run(service, http, ADMIN);
    expect(service.active).toBe(true);

    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 61_000);
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    http.expectOne('/api/editor/session').flush({ admin: null });
    await Promise.resolve();

    expect(service.active).toBe(false);
    expect(document.querySelector('astex-editor-toolbar')).toBeNull();
    expect(document.documentElement.classList.contains('admin-view')).toBe(false);
    vi.restoreAllMocks();
  });

  it('re-checks at most once a minute', async () => {
    const { service, http } = setup();
    await run(service, http, { admin: null });
    document.dispatchEvent(new Event('visibilitychange'));
    http.expectNone('/api/editor/session');
  });

  it('keeps the editor when the probe fails', async () => {
    const { service, http } = setup();
    await run(service, http, ADMIN);
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 61_000);
    document.dispatchEvent(new Event('visibilitychange'));
    http.expectOne('/api/editor/session').error(new ProgressEvent('error'));
    await Promise.resolve();
    expect(service.active).toBe(true);
    vi.restoreAllMocks();
  });

  it('never runs on the server', async () => {
    const { service, http, location } = setup('server');
    location.go('/', 'preview=1');
    await service.start();
    http.expectNone('/api/editor/session');
    expect(sessionStorage.getItem(PREVIEW_KEY)).toBeNull();
    expect(document.querySelector('astex-editor-toolbar')).toBeNull();
  });
});
