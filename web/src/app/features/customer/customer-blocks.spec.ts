import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { card } from '../../shared/product/product.spec-helpers';
import { CatalogApi } from '../catalog/catalog-api.service';
import { CheckoutStepsComponent } from './checkout-steps.component';
import { CustomerEmptyComponent } from './customer-empty.component';
import { CustomerShellComponent } from './customer-shell.component';
import { RecommendedProductsComponent } from './recommended-products.component';

const text = (el: Element) => el.textContent!.replace(/\s+/g, ' ').trim();

describe('CustomerShellComponent', () => {
  @Component({
    imports: [CustomerShellComponent],
    template: `
      <astex-customer-shell title="Количка" [description]="description()">
        <a customerAction href="/katalog">Продължи пазаруването</a>
        <p class="body">тяло</p>
      </astex-customer-shell>
    `,
  })
  class Host {
    description = signal('3 продукта във вашата количка');
  }

  function render() {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    return f;
  }

  it('renders the breadcrumb, h1, description, action and body', () => {
    const el = render().nativeElement as HTMLElement;
    expect(text(el.querySelector('astex-breadcrumb')!)).toBe('Начало›Количка');
    expect(el.querySelector('h1')!.textContent).toBe('Количка');
    expect(el.querySelector('.customer-page-head p')!.textContent).toBe(
      '3 продукта във вашата количка',
    );
    expect(el.querySelector('.customer-page-head [customerAction]')!.textContent).toContain(
      'Продължи пазаруването',
    );
    expect(el.querySelector('.body')!.textContent).toBe('тяло');
  });

  it('leaves the description out when empty and can focus the heading', () => {
    const f = render();
    f.componentInstance.description.set('');
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.customer-page-head p')).toBeNull();

    document.body.append(el);
    f.debugElement.children[0].componentInstance.focusHeading();
    expect(document.activeElement).toBe(el.querySelector('h1'));
    el.remove();
  });
});

describe('CustomerEmptyComponent', () => {
  function render(inputs: Record<string, string> = {}) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const f = TestBed.createComponent(CustomerEmptyComponent);
    f.componentRef.setInput('title', 'Количката е празна');
    for (const [k, v] of Object.entries(inputs)) f.componentRef.setInput(k, v);
    f.detectChanges();
    return f.nativeElement as HTMLElement;
  }

  it('defaults to «Разгледай каталога» → /katalog', () => {
    const el = render({ text: 'Добавете нужните продукти.' });
    expect(el.querySelector('h2')!.textContent).toBe('Количката е празна');
    expect(el.querySelector('p')!.textContent).toBe('Добавете нужните продукти.');
    const cta = el.querySelector('a')!;
    expect(cta.textContent!.trim()).toBe('Разгледай каталога');
    expect(cta.getAttribute('href')).toBe('/katalog');
  });

  it('takes its own call-to-action', () => {
    const el = render({ ctaLabel: 'Към поръчките', ctaLink: '/profil/porachki' });
    const cta = el.querySelector('a')!;
    expect(cta.textContent!.trim()).toBe('Към поръчките');
    expect(cta.getAttribute('href')).toBe('/profil/porachki');
  });
});

describe('CheckoutStepsComponent', () => {
  function render(current: 1 | 2 | 3) {
    const f = TestBed.createComponent(CheckoutStepsComponent);
    f.componentRef.setInput('current', current);
    f.detectChanges();
    return f.nativeElement as HTMLElement;
  }

  it('lists the three steps and marks only the current one', () => {
    const el = render(2);
    expect(el.querySelector('nav')!.getAttribute('aria-label')).toBe('Стъпки на поръчката');
    const steps = [...el.querySelectorAll('span')];
    expect(steps.map(text)).toEqual(['1 Количка', '2 Данни за доставка', '3 Потвърждение']);
    expect(steps.map((s) => s.getAttribute('aria-current'))).toEqual([null, 'step', null]);
    expect(el.querySelectorAll('b').length).toBe(3);
  });

  it('marks step 1 on the cart page', () => {
    const el = render(1);
    expect(el.querySelector('[aria-current="step"]')!.textContent).toContain('Количка');
  });
});

describe('RecommendedProductsComponent', () => {
  function setup(recommended: ReturnType<typeof vi.fn>) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CatalogApi, useValue: { recommended } },
      ],
    });
    const f = TestBed.createComponent(RecommendedProductsComponent);
    return f;
  }

  it('asks for the cards without the excluded ids and renders the head and cards', async () => {
    const recommended = vi.fn().mockReturnValue(of([card({ id: 5 }), card({ id: 6 })]));
    const f = setup(recommended);
    f.componentRef.setInput('exclude', [3, 1]);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();

    expect(recommended).toHaveBeenCalledTimes(1);
    expect(recommended).toHaveBeenCalledWith([1, 3]);
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('h2')!.textContent).toBe('Разгледайте още');
    const more = el.querySelector('.customer-section-head a')!;
    expect(more.textContent).toBe('Към каталога');
    expect(more.getAttribute('href')).toBe('/katalog');
    expect(el.querySelectorAll('astex-product-card').length).toBe(2);
  });

  it('renders nothing when the API has no cards', async () => {
    const f = setup(vi.fn().mockReturnValue(of([])));
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).querySelector('section')).toBeNull();
  });

  it('renders nothing when the request fails', async () => {
    const f = setup(vi.fn().mockReturnValue(throwError(() => new Error('x'))));
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).querySelector('section')).toBeNull();
  });

  it('does not ask again for the same set of ids, but does for a different one', async () => {
    const recommended = vi.fn().mockReturnValue(of([card({ id: 5 })]));
    const f = setup(recommended);
    f.componentRef.setInput('exclude', [2, 1]);
    f.detectChanges();
    await f.whenStable();
    expect(recommended).toHaveBeenCalledTimes(1);

    f.componentRef.setInput('exclude', [1, 2, 2]);
    f.detectChanges();
    await f.whenStable();
    expect(recommended).toHaveBeenCalledTimes(1);

    f.componentRef.setInput('exclude', [1, 2, 7]);
    f.detectChanges();
    await f.whenStable();
    expect(recommended).toHaveBeenCalledTimes(2);
    expect(recommended).toHaveBeenLastCalledWith([1, 2, 7]);
  });
});
