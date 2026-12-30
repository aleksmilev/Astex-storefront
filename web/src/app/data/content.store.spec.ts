import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ContentStore } from './content.store';

function setup() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  return { store: TestBed.inject(ContentStore), ctrl: TestBed.inject(HttpTestingController) };
}

describe('ContentStore', () => {
  it('serves texts and images from /api/content', async () => {
    const { store, ctrl } = setup();
    const loading = store.load();
    ctrl.expectOne('/api/content').flush({
      texts: { 'shared.phone': '+359 2 000 00 00' },
      images: { 'home.hero': { url: '/storage/hero.jpg', alt: 'Hero' } },
    });
    await loading;
    expect(store.text('shared.phone')()).toBe('+359 2 000 00 00');
    expect(store.image('home.hero')()).toEqual({ url: '/storage/hero.jpg', alt: 'Hero' });
    expect(store.image('home.none')()).toBeNull();
  });

  it('refresh() re-reads with a cache-busting parameter, updates the signals and throws on failure', async () => {
    const { store, ctrl } = setup();
    store.apply({ texts: { 'shared.phone': 'стар' }, images: {} });
    const phone = store.text('shared.phone');

    const refreshing = store.refresh();
    const req = ctrl.expectOne((r) => r.url === '/api/content');
    expect(req.request.params.has('_')).toBe(true);
    req.flush({ texts: { 'shared.phone': 'нов' }, images: {} });
    await refreshing;
    expect(phone()).toBe('нов');

    const failing = store.refresh();
    ctrl.expectOne((r) => r.url === '/api/content').flush('x', { status: 500, statusText: 'err' });
    await expect(failing).rejects.toBeDefined();
    expect(phone()).toBe('нов');
  });

  it('returns "" for an unknown key and warns once in dev', async () => {
    const { store, ctrl } = setup();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const loading = store.load();
    ctrl.expectOne('/api/content').flush({ texts: {}, images: {} });
    await loading;
    const missing = store.text('nope');
    expect(missing()).toBe('');
    store.text('nope')();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('stays empty and does not throw when the request fails', async () => {
    const { store, ctrl } = setup();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const loading = store.load();
    ctrl.expectOne('/api/content').flush('x', { status: 500, statusText: 'Server Error' });
    await expect(loading).resolves.toBeUndefined();
    expect(store.text('shared.phone')()).toBe('');
    expect(store.loaded()).toBe(true);
    warn.mockRestore();
  });

  it('updates existing text signals when the values are replaced', () => {
    const { store } = setup();
    const phone = store.text('shared.phone');
    store.apply({ texts: { 'shared.phone': '1' }, images: {} });
    expect(phone()).toBe('1');
    store.apply({ texts: { 'shared.phone': '2' }, images: {} });
    expect(phone()).toBe('2');
  });
});
