import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { EditorSession } from '../../../core/editor/editor-session.model';
import { EditorToolbarComponent } from './editor-toolbar.component';

const SESSION: EditorSession = {
  admin: { id: 1, name: 'Мария' },
  urls: {
    panel: 'http://localhost:8000/admin',
    account: 'http://localhost:8000/admin/my-account',
    logout: '/api/editor/logout',
    product_edit: 'http://localhost:8000/admin/products/{id}/edit',
    category_edit: 'http://localhost:8000/admin/categories/{id}/edit',
  },
};

@Component({
  template: '<div class="container" data-cms-product="AX-1001" data-product-id="42"></div>',
})
class ProductStubComponent {}

@Component({ template: 'x' })
class PlainComponent {}

describe('EditorToolbarComponent', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'produkt/:slug', component: ProductStubComponent },
          { path: 'plain', component: PlainComponent },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }),
  );

  function create() {
    const fixture = TestBed.createComponent(EditorToolbarComponent);
    fixture.componentRef.setInput('session', SESSION);
    fixture.detectChanges();
    return fixture;
  }

  it('has the brand and the four demo links in a labelled nav', () => {
    const el = create().nativeElement as HTMLElement;
    expect(el.querySelector('.brand')!.textContent).toContain('Административен панел');
    const nav = el.querySelector('nav')!;
    expect(nav.getAttribute('aria-label')).toBe('Административна навигация');
    const items = Array.from(nav.querySelectorAll('a, button')).map((n) => [
      n.textContent!.trim(),
      n.getAttribute('href'),
    ]);
    expect(items).toEqual([
      ['Потребителски изглед', '/?preview=1'],
      ['Управление', SESSION.urls.panel],
      ['Парола', SESSION.urls.account],
      ['Изход', null],
    ]);
  });

  it('shows «Редактирай продукта» only on a product page, linking to its Filament screen', async () => {
    const fixture = create();
    const el = fixture.nativeElement as HTMLElement;
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/plain');
    await new Promise((r) => setTimeout(r));
    fixture.detectChanges();
    expect(el.querySelector('.edit-product')).toBeNull();

    await harness.navigateByUrl('/produkt/laptop-ax-1001');
    await new Promise((r) => setTimeout(r));
    fixture.detectChanges();
    const link = el.querySelector('.edit-product') as HTMLAnchorElement;
    expect(link.textContent).toContain('Редактирай продукта');
    expect(link.getAttribute('href')).toBe('http://localhost:8000/admin/products/42/edit');

    await harness.navigateByUrl('/plain');
    await new Promise((r) => setTimeout(r));
    fixture.detectChanges();
    expect(el.querySelector('.edit-product')).toBeNull();
  });

  it('logs out through the API with a POST', () => {
    const fixture = create();
    const http = TestBed.inject(HttpTestingController);
    const button = (fixture.nativeElement as HTMLElement).querySelector(
      'button.linklike',
    ) as HTMLButtonElement;
    button.click();
    // The CSRF cookie request comes first, then the logout.
    http.expectOne('/sanctum/csrf-cookie').flush('');
    return new Promise<void>((resolve) =>
      setTimeout(() => {
        const req = http.expectOne('/api/editor/logout');
        expect(req.request.method).toBe('POST');
        resolve();
      }),
    );
  });
});
