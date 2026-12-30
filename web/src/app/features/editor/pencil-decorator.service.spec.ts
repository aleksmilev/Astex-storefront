import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EditorSession } from '../../core/editor/editor-session.model';
import { PageKeyService } from '../../core/page-key';
import { RegistryGroup } from './editor-registry.model';
import { PencilActions, PencilDecoratorService } from './pencil-decorator.service';

const SESSION: EditorSession = {
  admin: { id: 1, name: 'Мария' },
  urls: {
    panel: '/admin',
    account: '/admin/my-account',
    logout: '/api/editor/logout',
    product_edit: '/admin/products/{id}/edit',
    category_edit: '/admin/categories/{id}/edit',
  },
};

const group = (id: string, title: string, page: string | null): RegistryGroup => ({
  id,
  title,
  page,
  fields: [],
  images: [],
  overridden: false,
});

const GROUPS = [
  group('shared.topbar', 'Горна лента', null),
  group('shared.brand', 'Лого', null),
  group('home.hero', 'Основен банер', 'home'),
];

describe('PencilDecoratorService', () => {
  let page: ReturnType<typeof signal<string | null>>;
  let actions: { [K in keyof PencilActions]: ReturnType<typeof vi.fn> };
  let service: PencilDecoratorService;
  let root: HTMLElement;

  beforeEach(() => {
    page = signal<string | null>('home');
    actions = { openGroup: vi.fn(), openInfo: vi.fn(), navigate: vi.fn() };
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: PageKeyService, useValue: { current: page } }],
    });
    service = TestBed.inject(PencilDecoratorService);
    root = document.createElement('div');
    document.body.append(root);
  });
  afterEach(() => {
    service.stop();
    root.remove();
  });

  const pencils = () => Array.from(root.querySelectorAll<HTMLButtonElement>('.admin-overlay'));
  const start = () => service.start(GROUPS, SESSION, actions as unknown as PencilActions);

  it('adds one pencil per group host with a label, and a click opens the group', () => {
    root.innerHTML =
      '<div data-cms-group="shared.topbar"></div><section data-cms-group="home.hero"></section>';
    start();
    start();
    service.decorate();

    expect(pencils().map((p) => p.getAttribute('aria-label'))).toEqual([
      'Редактирай: Горна лента',
      'Редактирай: Основен банер',
    ]);
    expect(pencils()[0].title).toBe('Редактирай: Горна лента');
    expect(pencils()[0].querySelector('svg')).not.toBeNull();
    expect(root.querySelectorAll('.admin-edit-host').length).toBe(2);

    expect(pencils().map((p) => p.dataset['pencil'])).toEqual([
      'group:shared.topbar',
      'group:home.hero',
    ]);
    pencils()[1].click();
    expect(actions.openGroup).toHaveBeenCalledWith('home.hero');
  });

  it('skips groups of another page but keeps shared ones', () => {
    page.set(null);
    root.innerHTML =
      '<div data-cms-group="shared.topbar"></div><section data-cms-group="home.hero"></section>';
    start();
    expect(pencils().map((p) => p.getAttribute('aria-label'))).toEqual(['Редактирай: Горна лента']);

    page.set('home');
    service.decorate();
    expect(pencils().length).toBe(2);

    page.set('katalog');
    service.decorate();
    expect(pencils().length).toBe(1);
    expect(root.querySelector('[data-cms-group="home.hero"]')!.classList).not.toContain(
      'admin-edit-host',
    );
  });

  it('puts the pencil of a host inside a link beside it, and the click does not follow the link', () => {
    root.innerHTML =
      '<div id="par"><a href="#nowhere" data-cms-group="shared.brand">Лого</a></div>';
    start();

    const par = root.querySelector('#par')!;
    const button = par.querySelector<HTMLButtonElement>(':scope > .admin-overlay')!;
    expect(button).not.toBeNull();
    expect(root.querySelector('a')!.querySelector('.admin-overlay')).toBeNull();

    const link = root.querySelector('a')!;
    const followed = vi.fn((e: Event) => e.preventDefault());
    link.addEventListener('click', followed);
    button.click();
    expect(followed).not.toHaveBeenCalled();
    expect(actions.openGroup).toHaveBeenCalledWith('shared.brand');
  });

  it('adds an inline info pencil after the h1 that opens the page dialog', () => {
    root.innerHTML = '<div data-cms-info="kontakti"><h1>Контакти</h1></div>';
    start();
    const h1 = root.querySelector('h1')!;
    const button = h1.nextElementSibling as HTMLButtonElement;
    expect(button.classList).toContain('inline');
    expect(button.getAttribute('aria-label')).toBe('Редактирай: Контакти');
    button.click();
    expect(actions.openInfo).toHaveBeenCalledWith('kontakti');
  });

  it('adds an inline category pencil that navigates to the Filament screen', () => {
    root.innerHTML = '<h1 data-cms-category="7" data-cms-category-name="Лаптопи">Лаптопи</h1>';
    start();
    const button = root.querySelector('h1')!.nextElementSibling as HTMLButtonElement;
    expect(button.getAttribute('aria-label')).toBe('Редактирай: категория „Лаптопи“');
    button.click();
    expect(actions.navigate).toHaveBeenCalledWith('/admin/categories/7/edit');
  });

  it('adds a bottom-left card pencil per product, without opening the card', () => {
    root.innerHTML = `<main>
      <article data-product="AX-1001" data-product-id="11"><div class="product-visual"></div></article>
    </main>`;
    start();
    const visual = root.querySelector('.product-visual')!;
    const button = visual.querySelector<HTMLButtonElement>('.admin-overlay.card')!;
    expect(button.getAttribute('aria-label')).toBe('Редактирай: продукт AX-1001');

    const opened = vi.fn();
    visual.addEventListener('click', opened);
    button.click();
    expect(opened).not.toHaveBeenCalled();
    expect(actions.navigate).toHaveBeenCalledWith('/admin/products/11/edit');
  });

  it('ignores cards outside main and cards without an image area', () => {
    root.innerHTML = `<div data-product="A" data-product-id="1"><div class="product-visual"></div></div>
      <main><div data-product="B" data-product-id="2"></div></main>`;
    start();
    expect(pencils().length).toBe(0);
  });

  it('decorates new cards after a re-render and removes pencils of vanished hosts', async () => {
    root.innerHTML = `<main><div id="list">
      <div data-product="A" data-product-id="1"><div class="product-visual"></div></div>
    </div></main>`;
    start();
    expect(pencils().length).toBe(1);

    const list = root.querySelector('#list')!;
    list.innerHTML = `<div data-product="B" data-product-id="2"><div class="product-visual"></div></div>
      <div data-product="C" data-product-id="3"><div class="product-visual"></div></div>`;
    await new Promise((r) => setTimeout(r, 120));

    expect(pencils().map((p) => p.getAttribute('aria-label'))).toEqual([
      'Редактирай: продукт B',
      'Редактирай: продукт C',
    ]);
  });

  it('does not loop on its own mutations', async () => {
    root.innerHTML = '<div data-cms-group="shared.topbar"></div>';
    start();
    const spy = vi.spyOn(service, 'decorate');
    await new Promise((r) => setTimeout(r, 150));
    expect(spy).not.toHaveBeenCalled();
  });

  it('stop() removes every pencil and the host class', () => {
    root.innerHTML = '<div data-cms-group="shared.topbar"></div>';
    start();
    service.stop();
    expect(pencils().length).toBe(0);
    expect(root.querySelector('.admin-edit-host')).toBeNull();
  });
});
